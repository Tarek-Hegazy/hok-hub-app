-- 0001_extensions_enums.sql — الإكستنشنز + كل enum في public.
-- تنفيذ: بعد إنشاء الداتابيز (على سوبابيز بعض الإكستنشنز متاحة جاهزة).

create extension if not exists moddatetime with schema extensions version '1.0';
create extension if not exists pg_cron with schema pg_catalog version '1.6.4';
create extension if not exists pg_net with schema public version '0.19.5';
create extension if not exists pg_stat_statements with schema extensions version '1.11';
create extension if not exists pgcrypto with schema extensions version '1.3';
create extension if not exists supabase_vault with schema vault version '0.3.1';
create extension if not exists "uuid-ossp" with schema extensions version '1.1';

create type public.app_role as enum ('USER', 'CONTENT_CREATOR', 'MODERATOR', 'ADMIN', 'SHOP_OWNER', 'STREAMER');
create type public.user_gender as enum ('male', 'female');
