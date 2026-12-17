-- Babu admin panel: admins + activity log.
-- Run this file ONCE in Supabase Dashboard > SQL Editor
-- (after supabase/schema.sql, which creates romantic_sites).
-- Safe to run again: everything is idempotent.
--
-- Bootstrap admin: saqibbhai1201@gmail.com is always an admin,
-- even if their row is removed from public.admins. They can grant
-- admin to other emails from the website's /admin page.

create table if not exists public.admins (
  email text primary key,
  added_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  email text,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_log_created_at_idx
  on public.activity_log(created_at desc);
create index if not exists activity_log_email_idx
  on public.activity_log(email);

-- True when the signed-in user's email is the bootstrap admin or
-- is listed in public.admins. SECURITY DEFINER so RLS policies can
-- call it without recursing into the admins table policies.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    lower(auth.jwt() ->> 'email') = 'saqibbhai1201@gmail.com'
    or exists (
      select 1 from public.admins a
      where lower(a.email) = lower(auth.jwt() ->> 'email')
    ),
    false
  );
$$;

alter table public.admins enable row level security;
alter table public.activity_log enable row level security;

-- admins: only admins can see / add / remove admins.
drop policy if exists "Admins can view admins" on public.admins;
create policy "Admins can view admins"
  on public.admins for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins can add admins" on public.admins;
create policy "Admins can add admins"
  on public.admins for insert to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can remove admins" on public.admins;
create policy "Admins can remove admins"
  on public.admins for delete to authenticated
  using (public.is_admin());

-- activity_log: a signed-in user can only log their own activity
-- (their own user id + their own email from the JWT), and only
-- admins can read the log. Nobody can update/delete entries.
drop policy if exists "Users can log own activity" on public.activity_log;
create policy "Users can log own activity"
  on public.activity_log for insert to authenticated
  with check (
    user_id = auth.uid()
    and lower(email) = lower(auth.jwt() ->> 'email')
  );

drop policy if exists "Admins can view activity" on public.activity_log;
create policy "Admins can view activity"
  on public.activity_log for select to authenticated
  using (public.is_admin());

-- Drafts: owners keep their existing policies (schema.sql);
-- admins additionally can VIEW every draft (read-only).
drop policy if exists "Admins can view all romantic sites" on public.romantic_sites;
create policy "Admins can view all romantic sites"
  on public.romantic_sites for select to authenticated
  using (public.is_admin());

-- Seed the bootstrap admin.
insert into public.admins (email, added_by)
values ('saqibbhai1201@gmail.com', 'bootstrap')
on conflict (email) do nothing;

grant select, insert, delete on public.admins to authenticated;
grant select, insert on public.activity_log to authenticated;
grant all privileges on table public.admins to service_role;
grant all privileges on table public.activity_log to service_role;
