-- Self-service organization creation.
--
-- Any signed-in user may create one free organization. Creating it makes the
-- caller its owner and seeds the per-org singletons, categories and role matrix
-- so the new tenant is usable immediately.
--
-- Replaces the earlier platform-only `org.create` idea: creation is limited by
-- a per-user quota instead of a capability.

alter table public.organizations
  add column if not exists plan text not null default 'free'
    check (plan in ('free', 'pro'));

delete from public.access_grants where capability = 'org.create';
delete from public.access_capabilities where key = 'org.create';

create or replace function public.can_create_organization()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and not exists (
      select 1
      from public.organizations o
      where o.created_by = (select auth.uid())
        and o.plan = 'free'
        and o.status <> 'archived'
    );
$$;

revoke all on function public.can_create_organization() from public;
revoke all on function public.can_create_organization() from anon;
grant execute on function public.can_create_organization() to authenticated;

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
      -- Category grants point at the template org's categories; the new org
      -- gets fresh category rows, so only capability-level grants are copied.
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

-- Only active organizations can be entered or listed.
create or replace function public.my_organization_by_slug(p_slug text)
returns table (
  id uuid,
  slug text,
  name text,
  role text,
  status text,
  settings jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.slug, o.name, m.role, m.status, o.settings
  from public.organizations o
  join public.organization_members m on m.organization_id = o.id
  where o.slug = lower(btrim(p_slug))
    and o.status = 'active'
    and m.user_id = (select auth.uid())
  limit 1;
$$;

revoke all on function public.my_organization_by_slug(text) from public;
revoke all on function public.my_organization_by_slug(text) from anon;
grant execute on function public.my_organization_by_slug(text)
  to authenticated;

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
    and o.status = 'active'
  order by o.name;
$$;

revoke all on function public.my_organizations() from public;
revoke all on function public.my_organizations() from anon;
grant execute on function public.my_organizations() to authenticated;
