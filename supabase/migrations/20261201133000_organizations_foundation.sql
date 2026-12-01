-- Phase 0 (1/2): multi-organization foundation.
--
-- Creates organizations, memberships and invite links, backfills today's data
-- into «کوروش پارس», adds org-level capabilities and the request-scoped
-- organization context. Tenant tables gain organization_id in the follow-up
-- migration (2/2) together with the RLS rewrite.
--
-- Transitional behaviour: until the app sends the server-set
-- `x-organization-id` header, current_organization_id() falls back to the
-- caller's single active membership, so the existing single-tenant app keeps
-- working unchanged.

-- ---------------------------------------------------------------------------
-- 1. organizations
-- ---------------------------------------------------------------------------
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  name text not null
    check (char_length(btrim(name)) between 2 and 120),
  status text not null default 'active'
    check (status in ('active', 'suspended', 'archived')),
  created_by uuid references auth.users (id) on delete set null,
  -- { "branding": { "logo_url": ..., "background_color": ... },
  --   "auto_join_domains": ["example.com"] }
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.organizations is
  'Tenant rows. Every tenant-owned table carries organization_id.';
comment on column public.organizations.settings is
  'Branding (logo_url, background_color), auto_join_domains and future flags.';

drop trigger if exists organizations_touch on public.organizations;
create trigger organizations_touch
before update on public.organizations
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 2. memberships
-- ---------------------------------------------------------------------------
create table if not exists public.organization_members (
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'employee'
    check (role in ('employee', 'manager', 'ceo', 'admin', 'owner')),
  status text not null default 'active'
    check (status in ('invited', 'active', 'suspended')),
  department_id uuid references public.departments (id) on delete set null,
  employee_code text,
  joined_at timestamptz,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create unique index if not exists organization_members_code_key
  on public.organization_members (organization_id, employee_code)
  where employee_code is not null;

create index if not exists organization_members_user_idx
  on public.organization_members (user_id, status);
create index if not exists organization_members_org_role_idx
  on public.organization_members (organization_id, role);

comment on table public.organization_members is
  'Per-organization role, department and seat status. The role is not in the JWT.';

drop trigger if exists organization_members_touch on public.organization_members;
create trigger organization_members_touch
before update on public.organization_members
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 3. invite links (hashed, expiring, revocable)
-- ---------------------------------------------------------------------------
create table if not exists public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  token_hash text not null unique,
  role text not null default 'employee'
    check (role in ('employee', 'manager', 'ceo', 'admin')),
  email text,
  employee_code text,
  max_uses integer not null default 1
    check (max_uses between 1 and 500),
  uses integer not null default 0
    check (uses >= 0),
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists organization_invites_org_idx
  on public.organization_invites (organization_id, created_at desc);

comment on table public.organization_invites is
  'Hashed invite tokens; the raw link is shown once when the invite is created.';

-- ---------------------------------------------------------------------------
-- 4. backfill «کوروش پارس» and today's memberships
-- ---------------------------------------------------------------------------
insert into public.organizations (slug, name, status)
values ('kourosh-pars', 'کوروش پارس', 'active')
on conflict (slug) do nothing;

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
  p.department_id,
  p.employee_code,
  p.created_at,
  p.created_at
from public.profiles p
join public.organizations o on o.slug = 'kourosh-pars'
on conflict (organization_id, user_id) do nothing;

-- ---------------------------------------------------------------------------
-- 5. org-level capabilities
-- ---------------------------------------------------------------------------
insert into public.access_capabilities
  (key, group_key, sort_order, scopes, category_module)
values
  ('org.manage', 'org', 30, array['none', 'all'], null),
  ('org.members.invite', 'org', 40, array['none', 'all'], null),
  ('org.members.manage', 'org', 50, array['none', 'all'], null),
  -- Platform-level: not implied by any org role; the app catalogue omits it
  -- until the platform-admin flow lands.
  ('org.create', 'platform', 60, array['none', 'all'], null)
on conflict (key) do update
set group_key = excluded.group_key,
    sort_order = excluded.sort_order,
    scopes = excluded.scopes,
    category_module = excluded.category_module;

insert into public.access_grants
  (subject_type, role, capability, mode, scope)
values
  ('role', 'admin', 'org.members.invite', 'grant', 'all'),
  ('role', 'admin', 'org.members.manage', 'grant', 'all'),
  ('role', 'owner', 'org.manage', 'grant', 'all'),
  ('role', 'owner', 'org.members.invite', 'grant', 'all'),
  ('role', 'owner', 'org.members.manage', 'grant', 'all')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 6. tenant context
-- ---------------------------------------------------------------------------
-- The server Supabase client sets this header; the browser never chooses.
create or replace function public.request_organization_id()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_raw text;
begin
  begin
    v_raw := current_setting('request.headers', true)::jsonb
      ->> 'x-organization-id';
  exception when others then
    return null;
  end;

  if v_raw is null
    or v_raw !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then
    return null;
  end if;

  return v_raw::uuid;
end;
$$;

revoke all on function public.request_organization_id() from public;
revoke all on function public.request_organization_id() from anon;
grant execute on function public.request_organization_id() to authenticated;

create or replace function public.is_org_member(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and o.status = 'active'
  );
$$;

revoke all on function public.is_org_member(uuid) from public;
revoke all on function public.is_org_member(uuid) from anon;
grant execute on function public.is_org_member(uuid) to authenticated;

create or replace function public.org_role(p_organization_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select m.role
      from public.organization_members m
      where m.organization_id = p_organization_id
        and m.user_id = (select auth.uid())
        and m.status = 'active'
      limit 1
    ),
    'employee'
  );
$$;

revoke all on function public.org_role(uuid) from public;
revoke all on function public.org_role(uuid) from anon;
grant execute on function public.org_role(uuid) to authenticated;

create or replace function public.current_organization_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_header uuid;
  v_org uuid;
  v_count integer;
begin
  v_header := public.request_organization_id();
  if v_header is not null then
    if public.is_org_member(v_header) then
      return v_header;
    end if;
    -- Unknown header or foreign org: deny instead of falling back.
    return null;
  end if;

  -- Transitional fallback for the pre-refactor single-tenant app: resolve the
  -- caller's only active membership. With two memberships the header is
  -- required, so this can never pick the "wrong" org silently.
  select count(*), min(m.organization_id)
  into v_count, v_org
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and o.status = 'active';

  if v_count = 1 then
    return v_org;
  end if;

  return null;
end;
$$;

revoke all on function public.current_organization_id() from public;
revoke all on function public.current_organization_id() from anon;
grant execute on function public.current_organization_id() to authenticated;

-- My org picker data: only the caller's memberships.
create or replace function public.my_organizations()
returns table (
  id uuid,
  slug text,
  name text,
  role text,
  status text,
  is_current boolean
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
    m.organization_id = public.current_organization_id()
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = (select auth.uid())
    and m.status in ('invited', 'active')
    and o.status <> 'archived'
  order by o.name;
$$;

revoke all on function public.my_organizations() from public;
revoke all on function public.my_organizations() from anon;
grant execute on function public.my_organizations() to authenticated;

-- Role now comes from the membership, not the JWT. The JWT role is only a
-- transitional fallback for accounts that have no membership row yet.
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select m.role
      from public.organization_members m
      where m.user_id = (select auth.uid())
        and m.organization_id = public.current_organization_id()
        and m.status = 'active'
      limit 1
    ),
    nullif((select auth.jwt()) -> 'app_metadata' ->> 'role', ''),
    'employee'
  );
$$;

-- Per-org capability probe. Grants are still global in 1/2; the follow-up
-- migration adds organization_id to access_grants and this keeps working.
create or replace function public.org_capability_scope(
  p_organization_id uuid,
  p_capability text
)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_organization_id is null then 'none'
    when not public.is_org_member(p_organization_id) then 'none'
    when p_organization_id = public.current_organization_id()
      then public.capability_scope(p_capability)
    else 'none'
  end;
$$;

revoke all on function public.org_capability_scope(uuid, text) from public;
revoke all on function public.org_capability_scope(uuid, text) from anon;
grant execute on function public.org_capability_scope(uuid, text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 7. RLS for the org tables
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_invites enable row level security;

revoke all on table public.organizations from anon;
revoke all on table public.organization_members from anon;
revoke all on table public.organization_invites from anon;

grant select, update on table public.organizations to authenticated;
grant select, insert, update, delete on table public.organization_members
  to authenticated;
grant select, insert, update, delete on table public.organization_invites
  to authenticated;

drop policy if exists "organizations_select_member" on public.organizations;
create policy "organizations_select_member"
on public.organizations for select to authenticated
using (public.is_org_member(id));

drop policy if exists "organizations_update_manage" on public.organizations;
create policy "organizations_update_manage"
on public.organizations for update to authenticated
using (
  id = public.current_organization_id()
  and public.has_full_capability('org.manage')
)
with check (
  id = public.current_organization_id()
  and public.has_full_capability('org.manage')
);

drop policy if exists "organization_members_select" on public.organization_members;
create policy "organization_members_select"
on public.organization_members for select to authenticated
using (
  user_id = (select auth.uid())
  or (
    organization_id = public.current_organization_id()
    and public.has_full_capability('org.members.manage')
  )
);

drop policy if exists "organization_members_write" on public.organization_members;
create policy "organization_members_write"
on public.organization_members for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('org.members.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('org.members.manage')
);

drop policy if exists "organization_invites_manage" on public.organization_invites;
create policy "organization_invites_manage"
on public.organization_invites for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('org.members.invite')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('org.members.invite')
);

-- ---------------------------------------------------------------------------
-- Verification (run after `db push`):
--
--   select slug, name from public.organizations;
--   select count(*) from public.organization_members;                 -- = profiles
--   select count(*) from public.organization_members where role = 'owner'; -- 1
--   select public.current_organization_id();                          -- kourosh-pars uid
--   select * from public.my_organizations();
--   -- second org must see zero rows once 2/2 lands:
--   --   set local request.headers = '{"x-organization-id":"<other-org>"}';
-- ---------------------------------------------------------------------------
