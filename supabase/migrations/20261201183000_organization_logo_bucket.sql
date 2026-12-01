-- Public storage bucket for organization logos.
--
-- Uploads go through the settings server action, which re-checks `org.manage`
-- and writes with the service role; no client-side write policy is needed.
-- Reads are public because the logo is rendered in plain <img> tags on the org
-- picker and in the sidebar.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'org-assets',
  'org-assets',
  true,
  524288,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "org_assets_public_read" on storage.objects;
create policy "org_assets_public_read"
on storage.objects for select
to public
using (bucket_id = 'org-assets');

-- Verification:
--   select id, public, file_size_limit from storage.buckets where id = 'org-assets';
--   -- upload from the settings page, then:
--   select settings ->> 'logo_url' from public.organizations where slug = 'kourosh-pars';
