-- توكن الجهاز بيتقفل على حساب واحد بس. (24 ديسمبر)
--
-- المشكلة: device_tokens مفتاحه (user_id, token)، فالتوكن الواحد كان يقدر يفضل
-- مسجّل على حساب قديم بعد الخروج، وأي حساب تاني يدخل على نفس الجهاز بيضيف صف
-- تاني بنفس التوكن. كل الإرسال (رسايل الفريق، طلبات الانضمام، ردود البوستات،
-- البث) بيدور بالـuser_id، فالحساب القديم كان لسه بيوصله إشعار على جهاز خرج منه.

-- 1) نضف التكرار: نخلي أحدث صف لكل توكن.
delete from public.device_tokens d
where exists (
  select 1
  from public.device_tokens k
  where k.token = d.token
    and (k.updated_at, k.user_id) > (d.updated_at, d.user_id)
);

-- 2) توكن واحد = صف واحد = حساب واحد.
create unique index if not exists device_tokens_token_unique
  on public.device_tokens (token);

-- 3) الدخول بياخد التوكن من أي حساب تاني على نفس الجهاز في خطوة واحدة.
create or replace function public.claim_device_token(p_token text, p_platform text default null)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if p_token is null or length(trim(p_token)) = 0 then
    raise exception 'token_required';
  end if;

  delete from public.device_tokens where token = p_token;

  insert into public.device_tokens (user_id, token, platform, updated_at)
  values (auth.uid(), p_token, p_platform, now())
  on conflict (user_id, token) do update
    set platform = excluded.platform,
        updated_at = now();

  -- ونفس التوكن ميتفضلش مكتوب على بروفايل حساب تاني.
  update public.profiles
     set expo_push_token = null
   where expo_push_token = p_token
     and id <> auth.uid();
end;
$fn$;

-- 4) الخروج بيفكّ توكن الجهاز عن الحساب اللي خارج.
create or replace function public.release_device_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  delete from public.device_tokens
   where token = p_token
     and user_id = auth.uid();

  update public.profiles
     set expo_push_token = null
   where id = auth.uid()
     and expo_push_token = p_token;
end;
$fn$;

revoke all on function public.claim_device_token(text, text) from public;
revoke all on function public.release_device_token(text) from public;
grant execute on function public.claim_device_token(text, text) to authenticated;
grant execute on function public.release_device_token(text) to authenticated;
