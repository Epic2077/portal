-- Organization branding: expose the logo (and its tile colour) on the org picker.
--
-- Branding lives in `organizations.settings` (`logo_url`, `tagline`,
-- `background_color` = the colour behind the logo tile). The row is writable by
-- `org.manage` holders through RLS, so no new tables or policies are needed;
-- this migration only adds the logo fields to `my_organizations()` so the
-- sidebar switcher and the `/orgs` picker can render them without a second call.
--
-- A missing/empty `logo_url` means "use the portal logo" and is rendered as
-- `/logo/logo.png` by the app; an empty `background_color` means transparent.

drop function if exists public.my_organizations();

create function public.my_organizations()
returns table (
  id uuid,
  slug text,
  name text,
  role text,
  status text,
  is_current boolean,
  is_default boolean,
  logo_url text,
  logo_background text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.organization_id,
    o.slug,
    o.name,
    m.role,
    m.status,
    m.organization_id = public.current_organization_id(),
    o.is_default,
    nullif(btrim(coalesce(o.settings ->> 'logo_url', '')), ''),
    nullif(btrim(coalesce(o.settings ->> 'background_color', '')), '')
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = (select auth.uid())
    and m.status in ('invited', 'active')
    and o.status = 'active'
  order by o.is_default desc, o.name;
$$;

revoke all on function public.my_organizations() from public;
revoke all on function public.my_organizations() from anon;
grant execute on function public.my_organizations() to authenticated;

-- Verification:
--   select public.my_organizations();      -- logo_* are null until set
--   update public.organizations
--   set settings = settings || '{"logo_url":"https://example.com/logo.png"}'
--   where slug = 'kourosh-pars';           -- as an `org.manage` holder
