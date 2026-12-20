-- حالة التذكير اليومي: صف واحد لكل يوم بتوقيت القاهرة.
-- النوع بيتختار مرة واحدة في أول نداء بعد نص الليل، والوقت عشوائي جوّه واحدة
-- من أربع فترات، والإرسال بيحصل أول نداء بعد الوقت ده.
create table if not exists public.daily_push_state (
  day date primary key,
  push_type text not null,
  ref_id text,
  title text,
  body text,
  deeplink text,
  image_url text,
  scheduled_at timestamp with time zone not null,
  sent_at timestamp with time zone,
  sent_count integer default 0 not null,
  failed_count integer default 0 not null,
  created_at timestamp with time zone default now() not null
);

alter table public.daily_push_state enable row level security;
revoke all on public.daily_push_state from anon, authenticated;
grant all on public.daily_push_state to service_role;
