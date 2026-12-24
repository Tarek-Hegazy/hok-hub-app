-- 20261224000002_translations_and_game_data_admin.sql
--
-- 1) جدول `translations`: كاش الترجمة + طابور اللي لسه محتاج ترجمة.
--    المفتاح = sha256 للنص الإنجليزي الأصلي، فالجملة الواحدة بتترجم مرة واحدة
--    ومابتتدفعش تاني، ولو المصدر غيّر اسم الصف الترجمة بتفضل مربوطة بالنص
--    نفسه مش بالصف.
--    صف بـprovider='human' هو تصحيح بشري وبيغلب أي ترجمة آلية للأبد.
--
-- 2) دالتين للأدمن بيلفّوا حوالين نفس آلية `admin_request_sync` الموجودة:
--    `game_data_request(p_mode)` بيطلب تشغيل من GitHub، و`game_data_status()`
--    بيرجّع ملخص آخر تشغيل بشكل جاهز للعرض (فيه "مفيش جديد" صريحة).
--    السبب في وجودهم: شاشة الأدمن ماحتاجش تعرف أسماء المفاتيح ولا شكل
--    `sync_runs.details` — بترندر ملخص جاهز.

-- ---------------------------------------------------------------------------
-- كاش/طابور الترجمة
-- ---------------------------------------------------------------------------
create table if not exists public.translations (
  source_hash text primary key,
  source_text text not null,
  target_lang text not null default 'ar',
  arabic text not null,
  provider text not null,
  field text,
  table_name text,
  row_id text,
  flags jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.translations is 'كاش ترجمة نصوص بيانات اللعبة — المفتاح sha256 للنص الإنجليزي';
comment on column public.translations.provider is 'gemini | google | human — human بيغلب الآلي ومابيتكتبش فوقه';
comment on column public.translations.flags is 'نتيجة فحص الأمانة: أرقام ناقصة، طول غريب، لغة غلط…';

create index if not exists translations_table_row_idx on public.translations (table_name, row_id);
create index if not exists translations_provider_idx on public.translations (provider);

alter table public.translations enable row level security;

-- الأدمن بيقرا الطابور للمراجعة؛ الكتابة بالسيرفس رول بس (السحب).
drop policy if exists translations_admin_read on public.translations;
create policy translations_admin_read on public.translations
  for select to authenticated
  using (public.is_app_admin());

revoke all on public.translations from public, anon;
grant select on public.translations to authenticated;

-- ---------------------------------------------------------------------------
-- ملخص بيانات اللعبة (بدون حارس — بيتنادى من الدالة المحمية، ومابيتعرضش)
-- ---------------------------------------------------------------------------
create or replace function public.game_data_status_payload()
returns jsonb
language plpgsql
security definer
set search_path to public
as $function$
declare
  v_run record;
  v_details jsonb;
  v_categories jsonb := '{}'::jsonb;
  v_pending jsonb := '{}'::jsonb;
  v_missing jsonb := '{}'::jsonb;
  v_key text;
  v_src jsonb;
  v_added int := 0;
  v_updated int := 0;
  v_renamed int := 0;
  v_hidden int := 0;
  v_dupes int := 0;
  v_failed int := 0;
  v_pending_total int := 0;
  v_missing_total int := 0;
  v_summary text;
begin
  -- `found` اسم متغيّر داخلي في plpgsql، فلازم تأهيله باسم الجدول.
  select r.id, r.mode, r.ok, r.started_at, r.finished_at, r.found, r.added, r.details
    into v_run
  from public.sync_runs r
  where r.source = 'game_data'
  order by r.started_at desc
  limit 1;

  if v_run.id is null then
    return jsonb_build_object(
      'hasRun', false,
      'hasChanges', null,
      'summary', 'لسه مفيش تشغيل مسجّل لبيانات اللعبة',
      'categories', '{}'::jsonb,
      'pending', '{}'::jsonb,
      'needsTranslation', '{}'::jsonb,
      'lastRun', null
    );
  end if;

  v_details := coalesce(v_run.details, '{}'::jsonb);

  for v_key in select jsonb_object_keys(coalesce(v_details->'sources', '{}'::jsonb)) loop
    v_src := v_details->'sources'->v_key;
    v_categories := v_categories || jsonb_build_object(v_key, jsonb_build_object(
      'source', coalesce((v_src->>'sourceCount')::int, 0),
      'added', coalesce((v_src->>'added')::int, 0),
      'updated', coalesce((v_src->>'updated')::int, 0),
      'unchanged', coalesce((v_src->>'unchanged')::int, 0),
      'renamed', coalesce(jsonb_array_length(v_src->'renames'), 0),
      'translated', coalesce(jsonb_array_length(v_src->'translated'), 0),
      'needsTranslation', coalesce(jsonb_array_length(v_src->'needsTranslation'), 0),
      'hidden', coalesce(jsonb_array_length(v_details->'stale'->v_key->'hiddenNow'), 0),
      'duplicates', coalesce(jsonb_array_length(v_details->'duplicates'->v_key->'found'), 0),
      'failed', case when v_src ? 'error' then 1 else 0 end
    ));
    v_added := v_added + coalesce((v_src->>'added')::int, 0);
    v_updated := v_updated + coalesce((v_src->>'updated')::int, 0);
    v_renamed := v_renamed + coalesce(jsonb_array_length(v_src->'renames'), 0);
    v_hidden := v_hidden + coalesce(jsonb_array_length(v_details->'stale'->v_key->'hiddenNow'), 0);
    v_dupes := v_dupes + coalesce(jsonb_array_length(v_details->'duplicates'->v_key->'found'), 0);
    v_failed := v_failed + (case when v_src ? 'error' then 1 else 0 end);
    if v_src ? 'pendingIds' then
      v_pending := v_pending || jsonb_build_object(v_key, v_src->'pendingIds');
      v_pending_total := v_pending_total + coalesce(jsonb_array_length(v_src->'pendingIds'), 0);
    end if;
    if v_src ? 'needsTranslation' then
      v_missing := v_missing || jsonb_build_object(v_key, v_src->'needsTranslation');
      v_missing_total := v_missing_total + coalesce(jsonb_array_length(v_src->'needsTranslation'), 0);
    end if;
  end loop;

  v_summary := case
    when v_run.mode = 'check' and (v_added + v_updated + v_renamed) = 0
      then 'مفيش جديد — المصدر مطابق للقاعدة وقت آخر فحص'
    when v_run.mode <> 'check' and (v_added + v_updated + v_renamed + v_hidden + v_dupes) = 0
      then 'مفيش جديد — آخر تشغيل مالقاش حاجة تتغير'
    else format(
      'جديد %s · متغيّر %s · اتغيّر اسمه %s · اتخفت %s · تكرار %s',
      v_added, v_updated, v_renamed, v_hidden, v_dupes
    )
  end;
  if v_failed > 0 then
    v_summary := v_summary || format(' · %s مصدر فشل', v_failed);
  end if;
  if v_missing_total > 0 then
    v_summary := v_summary || format(' · %s نص محتاج ترجمة', v_missing_total);
  end if;

  return jsonb_build_object(
    'hasRun', true,
    'hasChanges', (v_added + v_updated + v_renamed + v_hidden + v_dupes) > 0,
    'summary', v_summary,
    'totals', jsonb_build_object(
      'added', v_added, 'updated', v_updated, 'renamed', v_renamed,
      'hidden', v_hidden, 'duplicates', v_dupes, 'failed', v_failed,
      'needsTranslation', v_missing_total, 'pending', v_pending_total
    ),
    'categories', v_categories,
    'pending', v_pending,
    'needsTranslation', v_missing,
    'lastRun', jsonb_build_object(
      'id', v_run.id,
      'mode', v_run.mode,
      'ok', v_run.ok,
      'startedAt', v_run.started_at,
      'finishedAt', v_run.finished_at,
      'found', v_run.found,
      'added', v_run.added
    )
  );
end;
$function$;

revoke all on function public.game_data_status_payload() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- الدالة اللي التطبيق بيناديها
-- ---------------------------------------------------------------------------
create or replace function public.game_data_status()
returns jsonb
language plpgsql
security definer
set search_path to public
as $function$
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  return public.game_data_status_payload();
end;
$function$;

revoke all on function public.game_data_status() from public, anon;
grant execute on function public.game_data_status() to authenticated;

-- طلب تشغيل: نفس dispatch الـworkflow اللي الأبطال بيستخدموه، بنفس التوكن
-- المحفوظ في Supabase Vault — فمفيش توكن في التطبيق ولا في الكود.
create or replace function public.game_data_request(p_mode text default 'apply')
returns jsonb
language plpgsql
security definer
set search_path to public
as $function$
declare
  v_mode text := case when p_mode = 'check' then 'check' else 'apply' end;
  v_result jsonb;
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  v_result := public.admin_request_sync(v_mode);
  return v_result || jsonb_build_object('mode', v_mode, 'pipeline', 'game_data');
end;
$function$;

revoke all on function public.game_data_request(text) from public, anon;
grant execute on function public.game_data_request(text) to authenticated;
