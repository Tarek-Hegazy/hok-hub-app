-- Admin RPCs (already applied to the live DB; kept here for documentation)
create or replace function public.admin_set_account_type(p_user_id uuid, p_type text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  if p_type not in ('USER','ADMIN','MODERATOR','SHOP_OWNER','STREAMER','CONTENT_CREATOR') then raise exception 'bad type'; end if;
  update public.profiles set account_type=p_type where id=p_user_id;
end $$;
revoke execute on function public.admin_set_account_type(uuid,text) from public, anon;
grant execute on function public.admin_set_account_type(uuid,text) to authenticated;

create or replace function public.admin_mute_user_days(p_user_id uuid, p_days int)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  update public.profiles set muted_until = case when p_days<=0 then null else now() + (p_days || ' days')::interval end where id=p_user_id;
end $$;
grant execute on function public.admin_mute_user_days(uuid,int) to authenticated;

-- admin_list_users: search by username, email, or short_id (ID)
drop function if exists public.admin_list_users(text,int,int);
create function public.admin_list_users(p_search text default '', p_limit int default 100, p_offset int default 0)
returns table(id uuid, username text, email text, account_type text, is_admin boolean, is_banned boolean, created_at timestamptz, last_seen_at timestamptz, short_id text)
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  return query
    select p.id, p.username, u.email::text, p.account_type, (p.account_type='ADMIN'), p.is_banned, u.created_at, p.last_seen_at, p.short_id::text
    from public.profiles p left join auth.users u on u.id=p.id
    where coalesce(p_search,'')='' or p.username ilike '%'||p_search||'%' or u.email ilike '%'||p_search||'%' or p.short_id::text = p_search
    order by u.created_at desc
    limit least(greatest(p_limit,1),500) offset greatest(p_offset,0);
end $$;
grant execute on function public.admin_list_users(text,int,int) to authenticated;
