-- Run once in Supabase SQL Editor after the existing schema.
alter table public.romantic_sites
  add column if not exists visitor_password_salt text,
  add column if not exists visitor_password_hash text;

-- Publishing is controlled by the server-side Edge Function using the service role.
-- Keep table RLS enabled; do not grant anonymous table access.
