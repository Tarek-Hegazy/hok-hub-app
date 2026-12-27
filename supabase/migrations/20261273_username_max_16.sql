-- اسم المستخدم: الحد الأقصى بقى 16 حرفًا بدل 14.
--
-- السبب: طارق طلب في فويس 27 ديسمبر 2026 (272374871) إن المستخدم يقدر يكتب
-- اسم من 16 حرف. الشاشة (src/utils/username.ts → USERNAME_MAX_LENGTH) بقت 16،
-- والدالتين دول لازم يطابقوها، وإلا أي اسم أطول من 14 كان هيترفض من السيرفر
-- برسالة USERNAME_INVALID والشاشة كانت هتسمح بيه.
--
-- مفيش تغيير في أي بيانات: الدالتين بس بيتعاد تعريفهم بنفس المنطق ونفس
-- الصلاحيات، والفرق الوحيد إن {3,14} بقت {3,16}.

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

  if v_name !~ '^[a-zA-Z0-9_ ء-ي٠-٩]{3,16}$' then
    raise exception 'USERNAME_INVALID: 3-16 chars, Arabic/English/numbers/underscore/space';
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

CREATE OR REPLACE FUNCTION public.change_username(p_new_username text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_last timestamptz;
  v_name text;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;

  v_name := trim(p_new_username);

  if v_name !~ '^[a-zA-Z0-9_ ء-ي٠-٩]{3,16}$' then
    raise exception 'USERNAME_INVALID: 3-16 chars, Arabic/English/numbers/underscore/space';
  end if;

  select username_changed_at into v_last from public.profiles where id = auth.uid();
  if v_last is not null and v_last > now() - interval '14 days' then
    raise exception 'USERNAME_COOLDOWN';
  end if;

  if exists (select 1 from public.profiles where lower(username) = lower(v_name) and id <> auth.uid()) then
    raise exception 'USERNAME_TAKEN';
  end if;

  update public.profiles set username = v_name, username_changed_at = now() where id = auth.uid();
  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;
end
$function$;

revoke all on function public.change_username(text) from public;
grant execute on function public.change_username(text) to authenticated;
