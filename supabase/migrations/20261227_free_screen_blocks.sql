-- «الشاشة الحرّة»: بلوكات بيكتبها الأدمن — صورة أو نص أو شارة أو زرار بلينك —
-- وكل بلوك ليه ترتيب وحالة ظهور. مفيش محتوى ثابت في الكود، الشاشة بتعرض
-- الجدول زي ما هو.

create table if not exists public.free_screen_blocks (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('image', 'text', 'badge', 'button')),
  title text,
  body text,
  image_url text,
  link_url text,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists free_screen_blocks_order_idx
  on public.free_screen_blocks (is_visible, sort_order);

comment on column public.free_screen_blocks.kind is 'نوع البلوك: صورة / نص / شارة / زرار بلينك';
comment on column public.free_screen_blocks.sort_order is 'الترتيب من الأصغر للأكبر';
comment on column public.free_screen_blocks.is_visible is 'لو false البلوك مخفي عن الشاشة';

alter table public.free_screen_blocks enable row level security;

-- الزائر بيقرا البلوكات الظاهرة بس.
drop policy if exists free_screen_blocks_read_public on public.free_screen_blocks;
create policy free_screen_blocks_read_public on public.free_screen_blocks
  for select using (is_visible = true);

-- الأدمن بيقرا كل حاجة (حتى المخفي) عشان يقدر يرتّبها.
drop policy if exists free_screen_blocks_read_admin on public.free_screen_blocks;
create policy free_screen_blocks_read_admin on public.free_screen_blocks
  for select to authenticated using (public.is_community_admin());

-- الإضافة والتعديل والحذف للأدمن بس، بنفس دالة الصلاحيات المستخدمة في
-- باقي جداول المجتمع.
drop policy if exists free_screen_blocks_admin_write on public.free_screen_blocks;
create policy free_screen_blocks_admin_write on public.free_screen_blocks
  for all to authenticated
  using (public.is_community_admin())
  with check (public.is_community_admin());

revoke all on public.free_screen_blocks from public, anon, authenticated;
grant select on public.free_screen_blocks to anon, authenticated;
grant insert, update, delete on public.free_screen_blocks to authenticated;
grant all on public.free_screen_blocks to service_role;
