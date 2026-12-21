-- فلتر الكلمات المسيئة: جدول الكلمات + صلاحية إدارة + فحص على السيرفر
-- كل الكلمات بتتخزن lowercase ومتطبّعة، والفحص بيتم بكلمات كاملة (word boundary).

create extension if not exists pg_trgm;

create table if not exists public.moderation_words (
  id bigserial primary key,
  word text not null,
  lang text not null default 'ar' check (lang in ('ar', 'en')),
  severity text not null default 'block' check (severity in ('block', 'warn')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists moderation_words_word_key on public.moderation_words (lower(word));

alter table public.moderation_words enable row level security;

drop policy if exists moderation_words_read on public.moderation_words;
create policy moderation_words_read on public.moderation_words
  for select to authenticated
  using (public.has_permission('moderation.words.manage'));

drop policy if exists moderation_words_write on public.moderation_words;
create policy moderation_words_write on public.moderation_words
  for all to authenticated
  using (public.has_permission('moderation.words.manage'))
  with check (public.has_permission('moderation.words.manage'));

-- مفتاح الصلاحية في الكتالوج (بيتفتح لأي نوع حساب من شاشة الصلاحيات)
insert into public.permissions_catalog (key, label_ar, description_ar, category, sort_order)
values ('moderation.words.manage','إدارة الكلمات المسيئة','إضافة وحذف الكلمات الممنوعة في الشات والبوستات','community',60)
on conflict (key) do update set label_ar=excluded.label_ar, description_ar=excluded.description_ar, category=excluded.category;

-- تطبيع النص: lowercase + توحيد الألف والهاء والتاء المربوطة + شيل التشكيل والعلامات
create or replace function public.moderation_normalize(p_text text)
returns text
language sql
immutable
as $$
  select trim(regexp_replace(
    regexp_replace(
      translate(lower(coalesce(p_text, '')), 'أإآةىؤئ', 'اااهيوي'),
      E'[\u064B-\u0652\u0640]', '', 'g'
    ),
    '\s+', ' ', 'g'
  ));
$$;

-- إضافة كلمة: بترجّع 'exists' لو موجودة بالفعل، 'ok' لو اتضافت
create or replace function public.moderation_word_add(p_word text, p_lang text default 'ar')
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_word text;
begin
  if not public.has_permission('moderation.words.manage') then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  v_word := public.moderation_normalize(p_word);
  if v_word = '' then
    raise exception 'EMPTY_WORD';
  end if;

  if exists (select 1 from public.moderation_words w where lower(w.word) = v_word) then
    return 'exists';
  end if;

  insert into public.moderation_words (word, lang, created_by)
  values (v_word, case when p_lang in ('ar','en') then p_lang else 'ar' end, auth.uid());

  perform public.log_admin_activity('word.add', 'moderation_words', v_word, jsonb_build_object('word', v_word));
  return 'ok';
end;
$$;

grant execute on function public.moderation_word_add(text, text) to authenticated;

create or replace function public.moderation_word_delete(p_id bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_word text;
begin
  if not public.has_permission('moderation.words.manage') then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  delete from public.moderation_words where id = p_id returning word into v_word;
  if v_word is null then
    return false;
  end if;

  perform public.log_admin_activity('word.delete', 'moderation_words', v_word, jsonb_build_object('word', v_word));
  return true;
end;
$$;

grant execute on function public.moderation_word_delete(bigint) to authenticated;

-- فحص النص: بترجّع أول كلمة ممنوعة موجودة أو null
create or replace function public.moderation_check(p_text text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select w.word
  from public.moderation_words w
  where w.severity = 'block'
    and public.moderation_normalize(p_text) ~ ('(^|[^a-z0-9ا-ي])' || regexp_replace(lower(w.word), '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') || '($|[^a-z0-9ا-ي])')
  order by length(w.word) desc
  limit 1;
$$;

grant execute on function public.moderation_check(text) to authenticated;

-- ===== الكلمات الأولية (عربي + إنجليزي) =====
insert into public.moderation_words (word, lang) values
  ('كلب','ar'),('كلبة','ar'),('حمار','ar'),('حمارة','ar'),('خنزير','ar'),('حقير','ar'),('حقيرة','ar'),
  ('تافه','ar'),('تافهة','ar'),('غبي','ar'),('غبية','ar'),('أغبياء','ar'),('اهبل','ar'),('هبلة','ar'),
  ('قذر','ar'),('قذرة','ar'),('وسخ','ar'),('وسخة','ar'),('شرموط','ar'),('شرموطة','ar'),('عاهر','ar'),
  ('عاهرة','ar'),('قواد','ar'),('منيك','ar'),('متناك','ar'),('نيك','ar'),('كس','ar'),('طيز','ar'),
  ('زبر','ar'),('عرص','ar'),('خول','ar'),('لوطي','ar'),('يلعن','ar'),('لعنة','ar'),('خرا','ar'),
  ('زبالة','ar'),('حثالة','ar'),('معفن','ar'),('معفنة','ar'),('مقرف','ar'),('مقرفة','ar'),
  ('fuck','en'),('fucking','en'),('fucker','en'),('shit','en'),('bitch','en'),('bastard','en'),
  ('asshole','en'),('dick','en'),('cunt','en'),('whore','en'),('slut','en'),('retard','en'),
  ('idiot','en'),('stupid','en'),('moron','en'),('nigger','en'),('faggot','en'),('rape','en'),
  ('kill yourself','en'),('kys','en')
on conflict (lower(word)) do nothing;

-- ===== فرض الفلتر على السيرفر: أي رسالة أو مشاركة فيها كلمة ممنوعة تترفض =====
create or replace function public.moderation_guard_text()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_text text;
  v_hit text;
begin
  v_text := coalesce(
    case when TG_TABLE_NAME = 'team_messages' then NEW.message
         when TG_TABLE_NAME = 'community_event_entries' then NEW.code_or_text
    end, '');

  if v_text = '' then
    return NEW;
  end if;

  v_hit := public.moderation_check(v_text);
  if v_hit is not null then
    raise exception 'BLOCKED_WORD' using errcode = 'P0001', hint = v_hit;
  end if;

  return NEW;
end;
$$;

drop trigger if exists team_messages_moderation_guard on public.team_messages;
create trigger team_messages_moderation_guard
  before insert or update of message on public.team_messages
  for each row execute function public.moderation_guard_text();

drop trigger if exists community_entries_moderation_guard on public.community_event_entries;
create trigger community_entries_moderation_guard
  before insert or update of code_or_text on public.community_event_entries
  for each row execute function public.moderation_guard_text();
