-- has_permission بيقرا صلاحيات نوع الحساب بس، ومش شايف المنح الفردية
-- (profile_permission_grants). effective_permission هو اللي بيجمع الاتنين،
-- فكل الفحوصات بتتحول ليه عشان المنح الفردية تشتغل فعلاً.

create or replace function public.admin_blockable_types()
returns setof public.blockable_account_types
language sql
stable
security definer
set search_path = public
as $fn$
  select * from public.blockable_account_types b
  where public.effective_permission('users.manage') or public.is_admin()
  order by b.allowed desc, b.account_type;
$fn$;

create or replace function public.admin_set_blockable_type(p_type text, p_allowed boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not (public.effective_permission('users.manage') or public.is_admin()) then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  insert into public.blockable_account_types (account_type, allowed, updated_at)
  values (p_type, p_allowed, now())
  on conflict (account_type) do update set allowed = excluded.allowed, updated_at = now();

  perform public.log_admin_activity(
    'block.types', 'blockable_account_types', p_type,
    jsonb_build_object('allowed', p_allowed)
  );
  return true;
end;
$fn$;

-- فلتر الكلمات: نفس المشكلة — الصلاحية كانت بتتقري بـhas_permission
drop policy if exists moderation_words_read on public.moderation_words;
create policy moderation_words_read on public.moderation_words
  for select to authenticated
  using (public.effective_permission('moderation.words.manage'));

drop policy if exists moderation_words_write on public.moderation_words;
create policy moderation_words_write on public.moderation_words
  for all to authenticated
  using (public.effective_permission('moderation.words.manage'))
  with check (public.effective_permission('moderation.words.manage'));

create or replace function public.moderation_word_add(p_word text, p_lang text default 'ar')
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_word text;
begin
  if not public.effective_permission('moderation.words.manage') then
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
$fn$;

create or replace function public.moderation_word_delete(p_id bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_word text;
begin
  if not public.effective_permission('moderation.words.manage') then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  delete from public.moderation_words where id = p_id returning word into v_word;
  if v_word is null then
    return false;
  end if;

  perform public.log_admin_activity('word.delete', 'moderation_words', v_word, jsonb_build_object('word', v_word));
  return true;
end;
$fn$;
