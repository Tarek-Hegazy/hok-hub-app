#!/usr/bin/env bash
# pull-schema.sh — يعيد توليد ملفات تصدير الباك إند من قاعدة بيانات سوبابيز.
#
# الاستخدام:
#   export DATABASE_URL='postgresql://postgres.<ref>:<DB_PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres'
#   ./pull-schema.sh /downloads
#
# ملاحظة: كلمة سر الداتابيز تتحط في متغير بيئة، مش في الملف ده.
# المتطلبات: pg_dump و psql (PostgreSQL client 15+). متوفرين في بيئة العمل.

set -euo pipefail

OUT="${1:-.}"
: "${DATABASE_URL:?لازم تحدد DATABASE_URL (connection string فيه كلمة سر الداتابيز)}"

PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -X -q -A -t)
mkdir -p "$OUT"

echo "==> 0001_extensions_enums.sql"
{
  echo "-- 0001_extensions_enums.sql — الإكستنشنز والـenums"
  echo "-- ملاحظة: بعض الإكستنشنز محتاجة صلاحيات سوبر يوزر أو متاحة على سوبابيز بس."
  "$PSQL[@]" -c "select 'create extension if not exists ' || quote_ident(extname) || ' with schema ' || quote_ident(n.nspname) || ' version ' || quote_literal(extversion) || ';'
                 from pg_extension e join pg_namespace n on n.oid = e.extnamespace
                 where extname not in ('plpgsql') order by extname;"
  echo
  "$PSQL[@]" -c "select 'create type public.' || quote_ident(t.typname) || ' as enum (' ||
                        string_agg(quote_literal(e.enumlabel), ', ' order by e.enumsortorder) || ');'
                 from pg_type t
                 join pg_enum e on e.enumtypid = t.oid
                 join pg_namespace n on n.oid = t.typnamespace
                 where n.nspname = 'public'
                 group by t.typname order by t.typname;"
} > "$OUT/0001_extensions_enums.sql"

echo "==> 0002_tables.sql  (schema only, no data)"
pg_dump "$DATABASE_URL" --schema=public --schema-only --no-owner --no-privileges \
        --no-publications --no-subscriptions --no-tablespaces \
  | awk '
      /^CREATE TABLE /            {intable=1}
      intable                     {print}
      /^\);$/ && intable          {print ""; intable=0}
    ' > "$OUT/0002_tables.sql"

echo "==> 0003_indexes.sql"
pg_dump "$DATABASE_URL" --schema=public --schema-only --no-owner --no-privileges \
  | grep -E '^CREATE (UNIQUE )?INDEX ' > "$OUT/0003_indexes.sql" || true

echo "==> 0004_functions.sql"
"$PSQL[@]" -c "select pg_get_functiondef(p.oid) || E';\n'
               from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public'
               order by p.proname, p.oid;" > "$OUT/0004_functions.sql"

echo "==> 0005_rls_policies.sql"
{
  "$PSQL[@]" -c "select 'alter table ' || quote_ident(schemaname) || '.' || quote_ident(tablename) || ' enable row level security;'
                 from pg_tables where schemaname = 'public' and rowsecurity order by tablename;"
  echo
  "$PSQL[@]" -c "select 'drop policy if exists ' || quote_ident(policyname) || ' on ' || quote_ident(schemaname) || '.' || quote_ident(tablename) || ';' || E'\n' ||
                        'create policy ' || quote_ident(policyname) || ' on ' || quote_ident(schemaname) || '.' || quote_ident(tablename) ||
                        ' as ' || lower(case when permissive = 'PERMISSIVE' then 'permissive' else 'restrictive' end) ||
                        ' for ' || lower(cmd) ||
                        ' to ' || array_to_string(roles, ', ') ||
                        coalesce(' using (' || qual || ')', '') ||
                        coalesce(' with check (' || with_check || ')', '') || ';'
                 from pg_policies
                 where schemaname in ('public','storage')
                 order by schemaname, tablename, policyname;"
} > "$OUT/0005_rls_policies.sql"

echo "==> 0006_grants.sql"
{
  "$PSQL[@]" -c "select 'grant ' || privilege_type || ' on ' || table_schema || '.' || table_name || ' to ' || grantee || ';'
                 from information_schema.role_table_grants
                 where table_schema = 'public' and grantee in ('anon','authenticated','service_role')
                 order by table_name, grantee, privilege_type;"
  "$PSQL[@]" -c "select 'grant ' || privilege_type || ' on sequence ' || table_schema || '.' || table_name || ' to ' || grantee || ';'
                 from information_schema.role_usage_grants
                 where object_type = 'SEQUENCE' and grantee in ('anon','authenticated','service_role');"
  "$PSQL[@]" -c "select 'grant ' || privilege_type || ' on function ' || routine_schema || '.' || routine_name || '(' ||
                        pg_get_function_identity_arguments(p.oid) || ') to ' || grantee || ';'
                 from information_schema.routine_privileges rp
                 join pg_proc p on p.proname = rp.routine_name
                 join pg_namespace n on n.oid = p.pronamespace and n.nspname = rp.routine_schema
                 where routine_schema = 'public' and grantee in ('anon','authenticated','service_role')
                 order by routine_name;"
} > "$OUT/0006_grants.sql"

echo "==> 0007_storage.sql"
{
  "$PSQL[@]" -c "select 'insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (' ||
                        quote_literal(id) || ', ' || quote_literal(name) || ', ' || public || ', ' ||
                        coalesce(file_size_limit::text, 'null') || ', ' ||
                        coalesce(quote_literal(allowed_mime_types::text), 'null') || ') on conflict (id) do nothing;'
                 from storage.buckets order by id;"
} > "$OUT/0007_storage.sql"
# سياسات storage.objects موجودة في 0005 (بتتولد مع نفس الاستعلام).

echo "==> 0008_triggers.sql"
pg_dump "$DATABASE_URL" --schema=public --schema-only --no-owner --no-privileges \
  | grep -E '^CREATE (CONSTRAINT )?TRIGGER ' > "$OUT/0008_triggers.sql" || true

echo "==> 0009_seed_config.sql"
{
  # 26 جدول = نفس اللي في الملف المرفوع، وبنفس ترتيبه (جداول الإعداد الأول
  # وبعدها المحتوى) عشان الـforeign keys تتقبل وقت الاسترجاع.
  for t in permissions_catalog account_type_permissions app_settings home_sections \
           ui_strings level_rewards payment_options account_type_styles hok_ranks \
           profile_avatar_borders profile_backgrounds profile_name_colors profile_name_fonts \
           sections heroes equipment equipment_recipes recipe_components spells emblems \
           talents carousel_items app_promotions free_screen_blocks hero_content_overrides \
           redeem_codes; do
    pg_dump "$DATABASE_URL" --data-only --inserts --no-owner --no-privileges \
            --table="public.$t" 2>/dev/null | grep -E '^INSERT INTO ' || true
  done
} > "$OUT/0009_seed_config.sql"

echo "تم. الملفات في: $OUT"
