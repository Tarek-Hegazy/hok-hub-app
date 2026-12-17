-- الاسم الأولي في الأونبوردنق: بديل عن التحديث المباشر على profiles.username.
-- الشاشة كانت بتعمل update مباشر (UsernameScreen) فبتتخطى قيد الـ14 يوم في
-- change_username. الدالة دي بتسمح بتعيين الاسم مرة واحدة بس، وبتبدأ عدّاد
-- الـ14 يوم من نفس اللحظة، وبعدها أي تغيير لازم يعدي على change_username.
--
-- الشرط: مسموح طول ما username_changed_at فاضي (المستخدم عمره ما غيّر اسمه
-- من الدالة). أول تعيين بيحط username_changed_at = now() فبيتكرر بعد كده.

CREATE OR REPLACE FUNCTION public.set_initial_username(p_username text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_name text;
  v_current text;
  v_changed_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  v_name := trim(p_username);

  if v_name !~ '^[a-zA-Z0-9_ ء-ي٠-٩]{3,14}$' then
    raise exception 'USERNAME_INVALID: 3-14 chars, Arabic/English/numbers/underscore/space';
  end if;

  select username, username_changed_at into v_current, v_changed_at
  from public.profiles
  where id = auth.uid();

  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  -- نفس الاسم: مفيش تغيير ومبنبدأش عدّاد الـ14 يوم.
  if v_current is not null and lower(v_current) = lower(v_name) then
    return;
  end if;

  if v_changed_at is not null then
    raise exception 'USERNAME_LOCKED: initial username already set, use change_username';
  end if;

  if exists (select 1 from public.profiles where lower(username) = lower(v_name) and id <> auth.uid()) then
    raise exception 'USERNAME_TAKEN';
  end if;

  update public.profiles
  set username = v_name, username_changed_at = now()
  where id = auth.uid();
end
$function$;

revoke all on function public.set_initial_username(text) from public;
grant execute on function public.set_initial_username(text) to authenticated;
