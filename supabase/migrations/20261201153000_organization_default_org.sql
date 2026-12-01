-- Default organization + membership backstop.
--
-- «کوروش پارس» (`kourosh-pars`) is the platform default tenant: every existing
-- user belongs to it, `/` opens it after login, and it is listed first in the
-- org switcher. The flag lives on the row so a second org never changes where
-- people land.
--
-- Also:
--   * backfills memberships for profiles created after the foundation migration
--     (so nobody is left without an organization),
--   * re-installs `create_organization()` without the category-grant copy that
--     referenced the template org's category rows,
--   * locks `is_default` against end-user updates.

-- ---------------------------------------------------------------------------
-- 1. default flag
-- ---------------------------------------------------------------------------
alter table public.organizations
  add column if not exists is_default boolean not null default false;

comment on column public.organizations.is_default is
  'The tenant `/` opens after login. Exactly one row may be true.';

create unique index if not exists organizations_default_key
  on public.organizations (is_default)
  where is_default;

update public.organizations
set is_default = true
where slug = 'kourosh-pars'
  and status = 'active'
  and not exists (select 1 from public.organizations where is_default);

-- Fallback for installs without «کوروش پارس»: the oldest active org wins.
update public.organizations o
set is_default = true
where o.id = (
  select id
  from public.organizations
  where status = 'active'
  order by created_at
  limit 1
)
and not exists (select 1 from public.organizations where is_default);

-- End users may edit name/settings through `org.manage`, never the default.
create or replace function public.protect_organization_default()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_default is distinct from old.is_default
    and (select auth.uid()) is not null then
    raise exception 'organization_default_locked' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_organization_default() from public;

drop trigger if exists organizations_protect_default on public.organizations;
create trigger organizations_protect_default
before update on public.organizations
for each row execute function public.protect_organization_default();

-- ---------------------------------------------------------------------------
-- 2. membership backstop
-- ---------------------------------------------------------------------------
-- Profiles that appeared after the foundation backfill (admin createUser,
-- dashboard edits) join «کوروش پارس» with their profile role/state so they are
-- never organization-less. Users who already belong to an org are left alone.
insert into public.organization_members (
  organization_id,
  user_id,
  role,
  status,
  department_id,
  employee_code,
  joined_at,
  created_at
)
select
  o.id,
  p.id,
  p.role,
  case when p.is_active then 'active' else 'suspended' end,
  (
    select d.id
    from public.departments d
    where d.id = p.department_id
      and d.organization_id = o.id
  ),
  p.employee_code,
  p.created_at,
  now()
from public.profiles p
join public.organizations o on o.slug = 'kourosh-pars'
where not exists (
  select 1
  from public.organization_members m
  where m.user_id = p.id
)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 3. create_organization(): keep seeded grants capability-level only
-- ---------------------------------------------------------------------------
-- The new org gets its own `access_categories` rows, so copying role grants that
-- point at the template org's categories would trip `validate_access_grant`
-- (category_organization mismatch). Self-contained copy of the previous body.
create or replace function public.create_organization(
  p_name text,
  p_slug text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_slug text;
  v_name text;
  v_org uuid;
  v_template uuid;
  v_free_count integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  v_name := btrim(coalesce(p_name, ''));
  v_slug := lower(btrim(coalesce(p_slug, '')));

  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'org_name_invalid' using errcode = '22023';
  end if;

  if v_slug !~ '^[a-z0-9][a-z0-9-]{2,39}$' then
    raise exception 'org_slug_invalid' using errcode = '22023';
  end if;

  select count(*)
  into v_free_count
  from public.organizations o
  where o.created_by = v_uid
    and o.plan = 'free'
    and o.status <> 'archived';

  if v_free_count >= 1 then
    raise exception 'org_limit_reached' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.organizations o where o.slug = v_slug) then
    raise exception 'org_slug_taken' using errcode = 'P0001';
  end if;

  insert into public.organizations (slug, name, plan, created_by)
  values (v_slug, v_name, 'free', v_uid)
  returning id into v_org;

  insert into public.organization_members (
    organization_id, user_id, role, status, joined_at
  )
  values (v_org, v_uid, 'owner', 'active', now())
  on conflict (organization_id, user_id) do nothing;

  -- Per-org singletons.
  insert into public.app_settings (
    organization_id, id, price_per_day_irt, min_lead_days, max_advance_days
  )
  values (v_org, 1, 100000, 1, 14)
  on conflict (organization_id, id) do nothing;

  insert into public.digital_settings (organization_id, id)
  values (v_org, 1)
  on conflict (organization_id, id) do nothing;

  -- Template org supplies the shared data categories and the default role
  -- matrix; the owner console can change both for the new org afterwards.
  select o.id into v_template
  from public.organizations o
  where o.slug = 'kourosh-pars';

  if v_template is not null then
    insert into public.access_categories (
      organization_id, module, slug, name, description, sort_order, is_active
    )
    select v_org, c.module, c.slug, c.name, c.description, c.sort_order, c.is_active
    from public.access_categories c
    where c.organization_id = v_template
    on conflict (organization_id, module, slug) do nothing;

    insert into public.access_grants (
      organization_id, subject_type, role, capability, mode, scope
    )
    select v_org, g.subject_type, g.role, g.capability, g.mode, g.scope
    from public.access_grants g
    where g.organization_id = v_template
      and g.subject_type = 'role'
      and g.category_id is null
    on conflict do nothing;
  end if;

  return jsonb_build_object(
    'id', v_org,
    'slug', v_slug,
    'name', v_name
  );
end;
$$;

revoke all on function public.create_organization(text, text) from public;
revoke all on function public.create_organization(text, text) from anon;
grant execute on function public.create_organization(text, text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 4. my_organizations(): expose + sort by the default tenant
-- ---------------------------------------------------------------------------
drop function if exists public.my_organizations();

create function public.my_organizations()
returns table (
  id uuid,
  slug text,
  name text,
  role text,
  status text,
  is_current boolean,
  is_default boolean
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
    o.is_default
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

-- ---------------------------------------------------------------------------
-- 5. verification
-- ---------------------------------------------------------------------------
-- Run after applying:
--   select slug, is_default from public.organizations order by is_default desc;
--   select count(*) from public.profiles p
--   where not exists (
--     select 1 from public.organization_members m where m.user_id = p.id
--   );                                                                -- 0
--   select * from public.my_organizations();                          -- default first
