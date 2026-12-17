-- The username change RPC. The client has accepted Arabic since the regex in
-- src/utils/username.ts was widened; this keeps the server rule in step so a
-- name that passes the sheet is the same name the database will store.
--
-- 3-14 characters, Arabic letters (ء through ي), Arabic-Indic digits (٠-٩),
-- Latin letters, digits, underscore and space. A plain ASCII range is not
-- enough and a \uXXXX escape does not work in a Postgres regex.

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
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  v_name := trim(p_new_username);

  if v_name !~ '^[a-zA-Z0-9_ ء-ي٠-٩]{3,14}$' then
    raise exception 'USERNAME_INVALID: 3-14 chars, Arabic/English/numbers/underscore/space';
  end if;

  select username_changed_at into v_last from public.profiles where id = auth.uid();

  if v_last is not null and v_last > now() - interval '14 days' then
    raise exception 'USERNAME_COOLDOWN';
  end if;

  if exists (select 1 from public.profiles where lower(username) = lower(v_name) and id <> auth.uid()) then
    raise exception 'USERNAME_TAKEN';
  end if;

  update public.profiles set username = v_name, username_changed_at = now() where id = auth.uid();
end
$function$;
