-- سجل نشاط الإدارة: كل عملية إدارية تتسجل (مين، إيه، على إيه، إمتى)
create table if not exists public.admin_activity_log (
  id bigserial primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_activity_log_created_idx on public.admin_activity_log (created_at desc);
create index if not exists admin_activity_log_actor_idx on public.admin_activity_log (actor_id, created_at desc);
create index if not exists admin_activity_log_action_idx on public.admin_activity_log (action, created_at desc);

alter table public.admin_activity_log enable row level security;

drop policy if exists admin_activity_read on public.admin_activity_log;
create policy admin_activity_read on public.admin_activity_log
  for select to authenticated
  using (public.is_admin());

-- الكتابة من السيرفر أو الأدمن فقط
drop policy if exists admin_activity_insert on public.admin_activity_log;
create policy admin_activity_insert on public.admin_activity_log
  for insert to authenticated
  with check (public.is_admin());

-- دالة التسجيل: بتاخد اسم العملية والهدف والتفاصيل وبتكتب صف واحد
create or replace function public.log_admin_activity(
  p_action text,
  p_target_type text default null,
  p_target_id text default null,
  p_details jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
  v_name text;
begin
  select coalesce(p.display_name, p.username, 'حساب') into v_name
  from public.profiles p where p.id = auth.uid();

  insert into public.admin_activity_log (actor_id, actor_name, action, target_type, target_id, details)
  values (auth.uid(), v_name, p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb))
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.log_admin_activity(text, text, text, jsonb) to authenticated;

-- قراءة السجل مع فلترة بالمستخدم ونوع العملية والفترة
create or replace function public.admin_activity_page(
  p_actor uuid default null,
  p_action text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit int default 100
)
returns setof public.admin_activity_log
language sql
stable
security definer
set search_path = public
as $$
  select * from public.admin_activity_log l
  where public.is_admin()
    and (p_actor is null or l.actor_id = p_actor)
    and (p_action is null or l.action = p_action)
    and (p_from is null or l.created_at >= p_from)
    and (p_to is null or l.created_at <= p_to)
  order by l.created_at desc
  limit least(coalesce(p_limit, 100), 500);
$$;

grant execute on function public.admin_activity_page(uuid, text, timestamptz, timestamptz, int) to authenticated;

-- أنواع العمليات المتاحة للفلتر
create or replace function public.admin_activity_actions()
returns table (action text, cnt bigint)
language sql
stable
security definer
set search_path = public
as $$
  select l.action, count(*)::bigint
  from public.admin_activity_log l
  where public.is_admin()
  group by l.action
  order by count(*) desc;
$$;

grant execute on function public.admin_activity_actions() to authenticated;
