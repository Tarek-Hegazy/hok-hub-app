-- 20261275_content_versions_more.sql
--
-- تلات جداول كانت لسه برّه النسخة الموحّدة، فكل واحدة كانت بتعمل فحص إصدار
-- منفصل في كل فتحة (شوفت التلاتة في قياس الفتحة على نسخة الويب):
-- free_screen_blocks · account_type_styles · recipe_components.
--
-- نفس النمط: صف في content_versions + trigger بيزوّد النسخة والعدّاد. الجداول
-- التلاتة عندها updated_at أصلاً.

insert into public.content_versions (table_name, version, rows_count, updated_at)
select
  t,
  0,
  coalesce(
    (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', t), false, true, '')))[1]::text::int,
    0
  ),
  now()
from unnest(array['free_screen_blocks', 'account_type_styles', 'recipe_components']) as t
on conflict (table_name) do update set rows_count = excluded.rows_count;

do $$
declare
  t text;
begin
  foreach t in array array['free_screen_blocks', 'account_type_styles', 'recipe_components']
  loop
    execute format('drop trigger if exists trg_content_version on public.%I', t);
    execute format(
      'create trigger trg_content_version after insert or update or delete on public.%I '
      'for each row execute function public.bump_content_version()', t);
  end loop;
end $$;

-- التراجع:
--   do $$ declare t text; begin
--     foreach t in array array['free_screen_blocks','account_type_styles','recipe_components'] loop
--       execute format('drop trigger if exists trg_content_version on public.%I', t);
--     end loop; end $$;
--   delete from public.content_versions
--    where table_name in ('free_screen_blocks','account_type_styles','recipe_components');
