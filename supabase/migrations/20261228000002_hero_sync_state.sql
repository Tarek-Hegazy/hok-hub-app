-- hero_sync_state: بصمة ملخص كل بطل من فهرس Camp.
-- الغرض: التشغيل اليومي بيسحب الفهرس مرة واحدة، وبيجيب صفحة تفاصيل البطل
-- بس لو بصمة ملخصه اتغيرت. يوم من غير تغييرات = طلبات الفهرس بس.
-- الأرقام (رانك/نسبة اختيار) بتتحدث من الفهرس كل تشغيل ومش داخلة في البصمة.
create table if not exists public.hero_sync_state (
  hero_id text primary key,
  fingerprint text not null,
  synced_at timestamptz not null default now()
);

comment on table public.hero_sync_state is 'بصمة ملخص البطل من فهرس Camp — تحكم أي بطل محتاج سحب تفاصيل';

alter table public.hero_sync_state enable row level security;
revoke all on public.hero_sync_state from public, anon, authenticated;
