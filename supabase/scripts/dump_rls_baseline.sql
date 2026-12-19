-- supabase/scripts/dump_rls_baseline.sql
--
-- بيولّد نص migration كامل لكل سياسات RLS الحالية على public + storage.objects،
-- بشكل idempotent (drop policy if exists + create policy) بنفس الأسماء
-- والـroles والـcmd والـUSING/CHECK بالحرف.
--
-- الاستخدام: شغّل الاستعلام في SQL editor، وخد عمود `sql` زي ما هو والصقه في
-- supabase/migrations/20261218210000_rls_baseline.sql. السكربت قراية بس.

select
  'drop policy if exists ' || quote_ident(policyname) || ' on ' || quote_ident(schemaname) || '.' || quote_ident(tablename) || ';'
  || E'\n' ||
  'create policy ' || quote_ident(policyname) || ' on ' || quote_ident(schemaname) || '.' || quote_ident(tablename)
  || ' as ' || lower(permissive)
  || ' for ' || lower(cmd)
  || ' to ' || array_to_string(roles, ', ')
  || coalesce(E'\n  using (' || qual || ')', '')
  || coalesce(E'\n  with check (' || with_check || ')', '')
  || ';' as sql
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- منح anon الحالية كـGRANT statements (للتوثيق):
-- select 'grant ' || string_agg(privilege_type, ', ' order by privilege_type)
--        || ' on public.' || quote_ident(table_name) || ' to anon;' as sql
-- from information_schema.role_table_grants
-- where grantee = 'anon' and table_schema = 'public'
-- group by table_name order by table_name;
