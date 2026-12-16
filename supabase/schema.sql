-- Romantic Website Maker: owner-private website drafts.
-- Run this file in Supabase Dashboard > SQL Editor.
-- Do not store visitor passwords in plaintext. Secure visitor-password
-- verification will be implemented server-side before public publishing.

create table if not exists public.romantic_sites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Our Little Love Story',
  slug text not null unique,
  content jsonb not null default '{}'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.romantic_sites enable row level security;

drop policy if exists "Owners can view their own romantic sites" on public.romantic_sites;
create policy "Owners can view their own romantic sites"
  on public.romantic_sites for select to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Owners can create their own romantic sites" on public.romantic_sites;
create policy "Owners can create their own romantic sites"
  on public.romantic_sites for insert to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can update their own romantic sites" on public.romantic_sites;
create policy "Owners can update their own romantic sites"
  on public.romantic_sites for update to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete their own romantic sites" on public.romantic_sites;
create policy "Owners can delete their own romantic sites"
  on public.romantic_sites for delete to authenticated
  using (auth.uid() = owner_id);

create index if not exists romantic_sites_owner_id_idx on public.romantic_sites(owner_id);

-- The Edge Function reads/writes this table with the service role, which
-- bypasses RLS but still needs table privileges. Without this grant every
-- publish/public-link request fails with 42501 permission denied.
grant all privileges on table public.romantic_sites to service_role;
grant select, insert, update, delete on table public.romantic_sites to authenticated;
