-- 20261225000001_translation_visibility_grace.sql
--
-- قاعدة الظهور اللي طارق طلبها (٢٥ ديسمبر): الصف اللي ترجمته ناقصة بيتحاول
-- يترجم كذا مرة، ولو الترجمة فشلت كلها بيفضل مستخبي **ساعة واحدة** من أول ما
-- اتسحب، وبعدها بيظهر بنصه الإنجليزي لحد ما حد يترجمه بنفسه.
--
-- ليه كده: الإخفاء الأبدي ورا ترجمة فاشلة بيمنع صاحب التطبيق من إنه يشوف
-- النص ويصلحه. وفي نفس الوقت أول ساعة بتدي المزوّد فرصة حقيقية، مش محاولة
-- واحدة وبس.
--
-- إزاي بتتنفذ:
--   1. `untranslated_since` — أول لحظة عرفنا فيها إن الصف ناقص ترجمة. السحب
--      بيسيبها زي ما هي طول ما النص ناقص (فالساعة مابتبدأش من الأول كل تشغيل)،
--      وبيمسحها لما الترجمة تنجح.
--   2. `hidden_reason` — سبب الإخفاء. السوّيبر بيفكّ `translation` بس، فصفوف
--      التكرار والصفوف اللي غابت عن المصدر مابتترجعش للظهور بالغلط.
--   3. `translation_grace_sweep()` — كل 5 دقايق: بتظهر أي صف مخفي بسبب الترجمة
--      وعدّت عليه ساعة، من غير ما تستنى تشغيل سحب جديد.
--   4. `translation_retry_dispatch()` — كل 5 دقايق: لو فيه صف ترجمته ناقصة،
--      بتنده مسار الترجمة في GitHub Actions (`mode=translate`) بحد أقصى مرة كل
--      10 دقايق. يعني الصف بياخد ~6 محاولات جوه الساعة بدل محاولة واحدة، وكل
--      محاولة جوّاها إعادة بـbackoff. المحاولات بتكمل (كل 10 دقايق) لحد 24
--      ساعة من أول ما الصف اتسحب، بعدها بيتساب لقايمة الترجمة اليدوية والسحب
--      الأسبوعي. لو مفيش صف مستني، مابتندهش حاجة خالص (مفيش دقايق Actions
--      بتتحرق على الفاضي).

alter table public.hero_combos add column if not exists untranslated_since timestamptz;
alter table public.hero_builds add column if not exists untranslated_since timestamptz;
alter table public.hero_combos add column if not exists hidden_reason text;
alter table public.hero_builds add column if not exists hidden_reason text;

comment on column public.hero_combos.untranslated_since is
  'أول لحظة اتسحب فيها الصف وترجمته ناقصة — الساعة بتتحسب منها، وبتتمسح لما الترجمة تكتمل';
comment on column public.hero_combos.hidden_reason is
  'translation | stale | duplicate | no_content — السوّيبر بيفك translation بس';

-- باك-فيل: الصفوف اللي فيها نص إنجليزي مكان العربي اتسجلت بلحظة أول سحب
-- لبيانات hub-game (2026-12-25 02:20:07Z، تشغيل رقم 72).
update public.hero_combos
   set untranslated_since = coalesce(untranslated_since, timestamptz '2026-12-25 02:20:07+00')
 where (title_en is not null and title_ar is not distinct from title_en)
    or (sequence_en is not null and sequence_ar is not distinct from sequence_en)
    or (description_en is not null and description_ar is not distinct from description_en);

update public.hero_builds
   set untranslated_since = coalesce(untranslated_since, timestamptz '2026-12-25 02:20:07+00')
 where (label_en is not null and label_ar is not distinct from label_en)
    or (when_en is not null and when_ar is not distinct from when_en);

update public.hero_combos
   set hidden_reason = 'translation'
 where is_visible is not true and untranslated_since is not null;

update public.hero_builds
   set hidden_reason = 'translation'
 where is_visible is not true and untranslated_since is not null;

-- --------------------------------------------------------------------------
-- 1) سوّيبر الساعة: إظهار اللي عدّت عليه ساعة وترجمته لسه ناقصة
-- --------------------------------------------------------------------------
create or replace function public.translation_grace_sweep()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  total integer := 0;
  n integer := 0;
begin
  update public.hero_combos
     set is_visible = true,
         hidden_reason = null,
         updated_at = now()
   where is_visible is not true
     and hidden_reason = 'translation'
     and untranslated_since is not null
     and untranslated_since < now() - interval '60 minutes';
  get diagnostics n = row_count;
  total := total + n;

  update public.hero_builds
     set is_visible = true,
         hidden_reason = null,
         updated_at = now()
   where is_visible is not true
     and hidden_reason = 'translation'
     and untranslated_since is not null
     and untranslated_since < now() - interval '60 minutes';
  get diagnostics n = row_count;
  total := total + n;

  return total;
end;
$$;

revoke all on function public.translation_grace_sweep() from public;

-- --------------------------------------------------------------------------
-- 2) محاولات الترجمة جوه الساعة: ننده مسار الترجمة كل 10 دقايق لو فيه ناقص
-- --------------------------------------------------------------------------
create or replace function public.translation_retry_dispatch()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'net', 'vault'
as $$
declare
  v_pending integer := 0;
  v_last timestamptz;
  v_token text;
  v_request_id bigint;
begin
  select
    (select count(*) from public.hero_combos
      where untranslated_since is not null
        and untranslated_since > now() - interval '24 hours')
  + (select count(*) from public.hero_builds
      where untranslated_since is not null
        and untranslated_since > now() - interval '24 hours')
  + (select count(*) from public.equipment where coalesce(name->>'ar','') = '')
  + (select count(*) from public.talents where coalesce(name->>'ar','') = '')
  + (select count(*) from public.spells where coalesce(name->>'ar','') = '')
  into v_pending;

  if v_pending = 0 then
    return jsonb_build_object('ok', true, 'skipped', 'nothing_pending');
  end if;

  -- حد أقصى محاولة كل 10 دقايق: التشغيل نفسه بياخد دقيقة-دقيقتين، والفاصل
  -- بيدي quota المزوّد فرصة يرجع.
  select max(started_at) into v_last
    from public.sync_runs
   where details ? 'translateOnly';
  if v_last is not null and v_last > now() - interval '9 minutes' then
    return jsonb_build_object('ok', true, 'skipped', 'recent_attempt', 'last', v_last, 'pending', v_pending);
  end if;

  select decrypted_secret into v_token
    from vault.decrypted_secrets
   where name = 'github_sync_token'
   limit 1;
  if v_token is null or length(v_token) = 0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token', 'pending', v_pending);
  end if;

  select net.http_post(
    url := 'https://api.github.com/repos/Tarek-Hegazy/hok-hub-app/actions/workflows/sync.yml/dispatches',
    headers := jsonb_build_object(
      'Accept', 'application/vnd.github+json',
      'Authorization', 'Bearer ' || v_token,
      'Content-Type', 'application/json',
      'User-Agent', 'hokhub-translate-retry'
    ),
    body := jsonb_build_object(
      'ref', 'main',
      'inputs', jsonb_build_object('mode', 'translate', 'reason', 'translation-retry')
    ),
    timeout_milliseconds := 15000
  ) into v_request_id;

  return jsonb_build_object('ok', true, 'request_id', v_request_id, 'pending', v_pending);
end;
$$;

revoke all on function public.translation_retry_dispatch() from public;

-- --------------------------------------------------------------------------
-- 3) الجدولة
-- --------------------------------------------------------------------------
do $$
begin
  perform cron.unschedule('translation-grace-sweep');
exception when others then null;
end $$;

do $$
begin
  perform cron.unschedule('translation-retry-dispatch');
exception when others then null;
end $$;

select cron.schedule('translation-grace-sweep', '*/5 * * * *', $job$select public.translation_grace_sweep()$job$);
select cron.schedule('translation-retry-dispatch', '2-57/5 * * * *', $job$select public.translation_retry_dispatch()$job$);
