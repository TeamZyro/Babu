-- Run once in Supabase SQL Editor after the original schema.sql.
-- Private media bucket: uploaded objects are scoped to the authenticated owner's UID.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('romantic-media','romantic-media',false,52428800,
  array['image/jpeg','image/png','image/webp','image/gif','audio/mpeg','audio/mp4','audio/wav','audio/ogg','audio/aac'])
on conflict (id) do update set public=false, file_size_limit=52428800,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Owners can read their romantic media" on storage.objects;
create policy "Owners can read their romantic media" on storage.objects
for select to authenticated using (bucket_id='romantic-media' and split_part(name,'/',1)=auth.uid()::text);

drop policy if exists "Owners can upload their romantic media" on storage.objects;
create policy "Owners can upload their romantic media" on storage.objects
for insert to authenticated with check (bucket_id='romantic-media' and split_part(name,'/',1)=auth.uid()::text);

drop policy if exists "Owners can update their romantic media" on storage.objects;
create policy "Owners can update their romantic media" on storage.objects
for update to authenticated using (bucket_id='romantic-media' and split_part(name,'/',1)=auth.uid()::text)
with check (bucket_id='romantic-media' and split_part(name,'/',1)=auth.uid()::text);

drop policy if exists "Owners can delete their romantic media" on storage.objects;
create policy "Owners can delete their romantic media" on storage.objects
for delete to authenticated using (bucket_id='romantic-media' and split_part(name,'/',1)=auth.uid()::text);
