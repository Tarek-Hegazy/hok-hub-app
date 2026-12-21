create or replace function public.register_app_version(p_version text)
returns text language plpgsql security definer set search_path = public as $fn$
declare v_new text := btrim(coalesce(p_version, '')); v_current text;
begin
  if v_new !~ '^[0-9]+(\.[0-9]+){0,3}$' then return null; end if;
  select value into v_current from public.app_settings where key = 'app.latest_version';
  if v_current is null or btrim(v_current) = ''
     or string_to_array(v_new, '.')::int[] > string_to_array(btrim(v_current), '.')::int[] then
    insert into public.app_settings (key, value, updated_at) values ('app.latest_version', v_new, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
    return v_new;
  end if;
  return v_current;
exception when others then return null;
end; $fn$;
grant execute on function public.register_app_version(text) to anon, authenticated;
