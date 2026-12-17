-- Run once in Supabase SQL Editor after the existing schema.
alter table public.romantic_sites
  add column if not exists visitor_password_salt text,
  add column if not exists visitor_password_hash text;

-- Publishing is controlled by the server-side Edge Function using the service role.
-- Keep table RLS enabled; do not grant anonymous table access.

-- Same grant as schema.sql, repeated so running only this file also fixes
-- 42501 "permission denied for table romantic_sites" in the Edge Function.
grant all privileges on table public.romantic_sites to service_role;
grant select, insert, update, delete on table public.romantic_sites to authenticated;
