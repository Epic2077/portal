-- Phase 0 (2/2): tenant scoping for every organization-owned table.
--
-- Adds organization_id everywhere, rekeys the per-org singletons and unique
-- keys, rewrites the access resolvers to resolve inside the current org and
-- replaces every RLS policy with an organization boundary.
--
-- Requires 20261201133000_organizations_foundation.sql (orgs + memberships).

-- ---------------------------------------------------------------------------
-- 0. helpers
-- ---------------------------------------------------------------------------
-- Only used for service-role writes during the transition: when exactly one
-- active organization exists we can infer it. With two orgs the caller must
-- supply organization_id explicitly.
create or replace function public.default_organization_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select (
    select o.id
    from public.organizations o
    where o.status = 'active'
    order by o.created_at
    limit 1
  )
  where (
    select count(*) from public.organizations where status = 'active'
  ) = 1;
$$;

revoke all on function public.default_organization_id() from public;
revoke all on function public.default_organization_id() from anon;
grant execute on function public.default_organization_id() to authenticated;

-- Fills / locks organization_id on every tenant table.
create or replace function public.set_row_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.organization_id := old.organization_id;
    return new;
  end if;

  new.organization_id := coalesce(
    new.organization_id,
    public.current_organization_id(),
    public.default_organization_id()
  );

  if new.organization_id is null then
    raise exception 'organization_required' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.set_row_organization() from public;

-- ---------------------------------------------------------------------------
-- 1. add organization_id everywhere, backfill, guard triggers
-- ---------------------------------------------------------------------------
do $$
declare
  v_org uuid;
  v_table text;
begin
  select id into v_org
  from public.organizations
  where slug = 'kourosh-pars';

  if v_org is null then
    raise exception 'kourosh-pars organization missing; apply the foundation migration first';
  end if;

  foreach v_table in array array[
    'departments',
    'app_settings',
    'weekly_menu',
    'menu_overrides',
    'lunch_reservations',
    'lunch_guests',
    'services',
    'service_orders',
    'digital_settings',
    'v2ray_quotas',
    'v2ray_configs',
    'access_categories',
    'access_grants',
    'org_board_posts',
    'org_events'
  ]
  loop
    execute format(
      'alter table public.%I add column if not exists organization_id uuid references public.organizations (id) on delete cascade',
      v_table
    );
    execute format(
      'update public.%I set organization_id = $1 where organization_id is null',
      v_table
    ) using v_org;
    execute format(
      'alter table public.%I alter column organization_id set not null',
      v_table
    );
    execute format(
      'create index if not exists %I on public.%I (organization_id)',
      v_table || '_organization_idx',
      v_table
    );
    execute format(
      'drop trigger if exists %I on public.%I',
      v_table || '_org_guard',
      v_table
    );
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function public.set_row_organization()',
      v_table || '_org_guard',
      v_table
    );
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. per-org keys
-- ---------------------------------------------------------------------------
-- departments: name becomes unique per org; (org, id) supports lookups.
alter table public.departments drop constraint if exists departments_name_key;
alter table public.departments
  add constraint departments_org_name_key unique (organization_id, name);
create unique index if not exists departments_org_id_key
  on public.departments (organization_id, id);

-- per-org singleton settings keep id = 1.
alter table public.app_settings drop constraint if exists app_settings_pkey;
alter table public.app_settings add primary key (organization_id, id);

alter table public.weekly_menu drop constraint if exists weekly_menu_pkey;
alter table public.weekly_menu
  add primary key (organization_id, weekday);

alter table public.menu_overrides drop constraint if exists menu_overrides_pkey;
alter table public.menu_overrides
  add primary key (organization_id, service_date);

alter table public.lunch_reservations
  drop constraint if exists lunch_reservations_user_date_key;
alter table public.lunch_reservations
  add constraint lunch_reservations_org_user_date_key
  unique (organization_id, user_id, service_date);
create index if not exists lunch_reservations_org_date_idx
  on public.lunch_reservations (organization_id, service_date);

drop index if exists public.lunch_guests_date_name_key;
create unique index if not exists lunch_guests_org_date_name_key
  on public.lunch_guests (
    organization_id, service_date, lower(btrim(name))
  );
create index if not exists lunch_guests_org_date_idx
  on public.lunch_guests (organization_id, service_date);

alter table public.services drop constraint if exists services_slug_key;
alter table public.services
  add constraint services_org_slug_key unique (organization_id, slug);
create unique index if not exists services_org_id_key
  on public.services (organization_id, id);

alter table public.service_orders
  drop constraint if exists service_orders_user_id_service_id_service_date_key;
alter table public.service_orders
  add constraint service_orders_org_user_service_date_key
  unique (organization_id, user_id, service_id, service_date);
create index if not exists service_orders_org_date_idx
  on public.service_orders (organization_id, service_date);
create index if not exists service_orders_org_service_idx
  on public.service_orders (organization_id, service_id, service_date);

alter table public.digital_settings drop constraint if exists digital_settings_pkey;
alter table public.digital_settings add primary key (organization_id, id);

alter table public.v2ray_quotas drop constraint if exists v2ray_quotas_pkey;
alter table public.v2ray_quotas add primary key (organization_id, user_id);

alter table public.v2ray_configs
  drop constraint if exists v2ray_configs_user_id_email_key;
alter table public.v2ray_configs
  add constraint v2ray_configs_org_user_email_key
  unique (organization_id, user_id, email);
create index if not exists v2ray_configs_org_status_idx
  on public.v2ray_configs (organization_id, status);

alter table public.access_categories
  drop constraint if exists access_categories_module_slug_key;
alter table public.access_categories
  add constraint access_categories_org_module_slug_key
  unique (organization_id, module, slug);
create unique index if not exists access_categories_org_id_key
  on public.access_categories (organization_id, id);

drop index if exists public.access_grants_subject_capability_key;
create unique index if not exists access_grants_org_subject_key
  on public.access_grants (
    organization_id,
    subject_type,
    coalesce(role, ''),
    coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid),
    capability,
    coalesce(category_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );
create index if not exists access_grants_org_capability_idx
  on public.access_grants (organization_id, capability);

create index if not exists org_board_posts_org_pinned_idx
  on public.org_board_posts (organization_id, is_pinned desc, created_at desc);
create index if not exists org_events_org_starts_idx
  on public.org_events (organization_id, starts_at);

drop index if exists public.org_events_single_main_key;
create unique index if not exists org_events_org_single_main_key
  on public.org_events (organization_id)
  where is_main;

-- ---------------------------------------------------------------------------
-- 3. org-aware resolution
-- ---------------------------------------------------------------------------
create or replace function public.grant_scope_for(
  p_capability text,
  p_category_id uuid,
  p_role text,
  p_department_id uuid,
  p_user_id uuid
)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select case when g.mode = 'deny' then 'none' else g.scope end
      from public.access_grants g
      where g.organization_id = public.current_organization_id()
        and g.capability = p_capability
        and g.role is not distinct from p_role
        and g.department_id is not distinct from p_department_id
        and g.user_id is not distinct from p_user_id
        and g.category_id is not distinct from p_category_id
      limit 1
    ),
    (
      select case when g.mode = 'deny' then 'none' else g.scope end
      from public.access_grants g
      where g.organization_id = public.current_organization_id()
        and g.capability = p_capability
        and g.role is not distinct from p_role
        and g.department_id is not distinct from p_department_id
        and g.user_id is not distinct from p_user_id
        and g.category_id is null
        and p_category_id is not null
      limit 1
    ),
    'none'
  );
$$;

create or replace function public.layer_scope(
  p_subject_type text,
  p_department_ids uuid[],
  p_capability text,
  p_category_id uuid
)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select case
        when count(*) = 0 then null
        when bool_or(g.mode = 'deny') then 'none'
        else public.scope_from_rank(max(public.scope_rank(g.scope))::integer)
      end
      from public.access_grants g
      where g.organization_id = public.current_organization_id()
        and g.subject_type = p_subject_type
        and g.capability = p_capability
        and g.department_id = any(p_department_ids)
        and g.category_id is not distinct from p_category_id
    ),
    (
      select case
        when count(*) = 0 then null
        when bool_or(g.mode = 'deny') then 'none'
        else public.scope_from_rank(max(public.scope_rank(g.scope))::integer)
      end
      from public.access_grants g
      where g.organization_id = public.current_organization_id()
        and g.subject_type = p_subject_type
        and g.capability = p_capability
        and g.department_id = any(p_department_ids)
        and g.category_id is null
        and p_category_id is not null
    ),
    'none'
  );
$$;

create or replace function public.effective_scope(
  p_capability text,
  p_category_id uuid default null,
  p_user_id uuid default null
)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_uid uuid;
  v_role text;
  v_department_id uuid;
  v_role_scope text;
  v_team_scope text;
  v_manager_scope text;
  v_user_scope text;
begin
  v_org := public.current_organization_id();
  if v_org is null then
    return 'none';
  end if;

  v_uid := coalesce(p_user_id, (select auth.uid()));

  select m.role, m.department_id
  into v_role, v_department_id
  from public.organization_members m
  where m.organization_id = v_org
    and m.user_id = v_uid
    and m.status = 'active';

  -- Fail closed: no active membership in this org means no access.
  if v_role is null then
    return 'none';
  end if;

  if v_role = 'owner' and p_capability <> 'org.create' then
    return 'all';
  end if;

  v_role_scope := public.grant_scope_for(
    p_capability, p_category_id, v_role, null, null
  );

  v_team_scope := public.layer_scope(
    'team',
    case
      when v_department_id is null then array[]::uuid[]
      else array[v_department_id]
    end,
    p_capability,
    p_category_id
  );

  v_manager_scope := public.layer_scope(
    'team_manager',
    array(
      select d.id
      from public.departments d
      where d.manager_id = v_uid
        and d.organization_id = v_org
    ),
    p_capability,
    p_category_id
  );

  select coalesce(
    (
      select case when g.mode = 'deny' then 'none' else g.scope end
      from public.access_grants g
      where g.organization_id = v_org
        and g.subject_type = 'user'
        and g.user_id = v_uid
        and g.capability = p_capability
        and g.category_id is not distinct from p_category_id
      limit 1
    ),
    (
      select case when g.mode = 'deny' then 'none' else g.scope end
      from public.access_grants g
      where g.organization_id = v_org
        and g.subject_type = 'user'
        and g.user_id = v_uid
        and g.capability = p_capability
        and g.category_id is null
        and p_category_id is not null
      limit 1
    )
  ) into v_user_scope;

  if v_user_scope is not null then
    return v_user_scope;
  end if;

  return public.scope_from_rank(
    greatest(
      public.scope_rank(v_role_scope),
      public.scope_rank(v_team_scope),
      public.scope_rank(v_manager_scope)
    )
  );
end;
$$;

create or replace function public.team_department_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id
  from public.departments d
  where d.manager_id = (select auth.uid())
    and d.organization_id = public.current_organization_id()
  union
  select m.department_id
  from public.organization_members m
  where m.user_id = (select auth.uid())
    and m.organization_id = public.current_organization_id()
    and m.status = 'active'
    and m.department_id is not null;
$$;

create or replace function public.can_view_user(
  p_user_id uuid,
  p_capability text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_user_id = (select auth.uid()) then true
    else coalesce((
      select case
        when public.capability_scope(p_capability) = 'all' then true
        when public.capability_scope(p_capability) = 'team'
          then m.department_id is not null
            and m.department_id in (select public.team_department_ids())
        else false
      end
      from public.organization_members m
      where m.organization_id = public.current_organization_id()
        and m.user_id = p_user_id
        and m.status = 'active'
    ), false)
  end;
$$;

create or replace function public.lunch_day_category(p_service_date date)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select o.category_id
      from public.menu_overrides o
      where o.service_date = p_service_date
        and o.organization_id = public.current_organization_id()
    ),
    (
      select w.category_id
      from public.weekly_menu w
      where w.weekday = public.service_weekday(p_service_date)
        and w.is_enabled
        and w.organization_id = public.current_organization_id()
    )
  );
$$;

create or replace function public.can_view_service(
  p_service_id uuid,
  p_capability text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.services s
    where s.id = p_service_id
      and s.organization_id = public.current_organization_id()
      and public.category_scope(p_capability, s.category_id) <> 'none'
  );
$$;

create or replace function public.can_order_service(p_service_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.services s
    where s.id = p_service_id
      and s.is_active
      and s.organization_id = public.current_organization_id()
      and public.category_scope('services.view', s.category_id) <> 'none'
  );
$$;

create or replace function public.can_reserve(p_service_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  with cfg as (
    select
      coalesce(
        (
          select min_lead_days
          from public.app_settings
          where id = 1
            and organization_id = public.current_organization_id()
        ),
        1
      ) as min_lead_days,
      coalesce(
        (
          select max_advance_days
          from public.app_settings
          where id = 1
            and organization_id = public.current_organization_id()
        ),
        14
      ) as max_advance_days
  )
  select
    p_service_date is not null
    and p_service_date >= public.today_tehran() + (select min_lead_days from cfg)
    and p_service_date <= public.today_tehran() + (select max_advance_days from cfg)
    and public.service_weekday(p_service_date) <> 6
    and public.can_view_category(
      'lunch.view',
      public.lunch_day_category(p_service_date)
    )
    and not exists (
      select 1
      from public.menu_overrides o
      where o.service_date = p_service_date
        and o.organization_id = public.current_organization_id()
        and o.is_closed
    )
    and (
      exists (
        select 1
        from public.menu_overrides o
        where o.service_date = p_service_date
          and o.organization_id = public.current_organization_id()
      )
      or exists (
        select 1
        from public.weekly_menu w
        where w.weekday = public.service_weekday(p_service_date)
          and w.is_enabled
          and w.organization_id = public.current_organization_id()
      )
    );
$$;

create or replace function public.can_manage_reservation_day(p_service_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  with cfg as (
    select coalesce(
      (
        select max_advance_days
        from public.app_settings
        where id = 1
          and organization_id = public.current_organization_id()
      ),
      14
    ) as max_advance_days
  )
  select
    p_service_date is not null
    and p_service_date >= public.today_tehran()
    and (
      p_service_date > public.today_tehran()
      or public.before_lunch_cutoff()
    )
    and p_service_date <= public.today_tehran() + (select max_advance_days from cfg)
    and public.service_weekday(p_service_date) <> 6
    and public.can_view_category(
      'lunch.view',
      public.lunch_day_category(p_service_date)
    )
    and not exists (
      select 1
      from public.menu_overrides o
      where o.service_date = p_service_date
        and o.organization_id = public.current_organization_id()
        and o.is_closed
    )
    and (
      exists (
        select 1
        from public.menu_overrides o
        where o.service_date = p_service_date
          and o.organization_id = public.current_organization_id()
      )
      or exists (
        select 1
        from public.weekly_menu w
        where w.weekday = public.service_weekday(p_service_date)
          and w.is_enabled
          and w.organization_id = public.current_organization_id()
      )
    );
$$;

create or replace function public.set_reservation_price()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  v_org := coalesce(
    new.organization_id,
    public.current_organization_id(),
    public.default_organization_id()
  );

  if public.has_full_capability('lunch.manage')
    or public.has_capability('reports.lunch') then
    if not public.can_manage_reservation_day(new.service_date) then
      raise exception 'reservation_not_allowed'
        using errcode = 'P0001',
              hint = 'The date is outside the booking window or unavailable.';
    end if;
  elsif new.user_id = (select auth.uid()) then
    if not public.can_reserve(new.service_date) then
      raise exception 'reservation_not_allowed'
        using errcode = 'P0001',
              hint = 'The date is outside the booking window or unavailable.';
    end if;
  end if;

  if new.price_irt is null or new.price_irt = 0 then
    new.price_irt := coalesce(
      (
        select price_per_day_irt
        from public.app_settings
        where id = 1
          and organization_id = v_org
      ),
      100000
    );
  end if;

  return new;
end;
$$;

create or replace function public.prepare_service_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_service public.services%rowtype;
  v_org uuid;
begin
  v_org := coalesce(
    new.organization_id,
    public.current_organization_id(),
    public.default_organization_id()
  );

  select * into v_service
  from public.services
  where id = new.service_id
    and organization_id = v_org;

  if not found then
    raise exception 'service_not_found' using errcode = '22023';
  end if;

  if new.service_date <> public.today_tehran() then
    raise exception 'service_order_not_today' using errcode = '22023';
  end if;

  if new.quantity > v_service.max_per_day then
    raise exception 'service_quantity_out_of_range' using errcode = '22023';
  end if;

  if not v_service.is_active then
    raise exception 'service_inactive' using errcode = '22023';
  end if;

  if not public.can_order_service(new.service_id) then
    raise exception 'service_category_denied' using errcode = '42501';
  end if;

  new.unit_price_irt := v_service.price_irt;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. org-aware owner console RPCs
-- ---------------------------------------------------------------------------
create or replace function public.set_role_grants(
  p_role text,
  p_grants jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  v_org := public.current_organization_id();

  if v_org is null or not public.has_full_capability('permissions.manage') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_role not in ('employee', 'manager', 'ceo', 'admin', 'owner') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;

  delete from public.access_grants
  where organization_id = v_org
    and subject_type = 'role'
    and role = p_role;

  insert into public.access_grants
    (organization_id, subject_type, role, capability, mode, scope, created_by)
  select
    v_org,
    'role',
    p_role,
    g ->> 'capability',
    coalesce(g ->> 'mode', 'grant'),
    coalesce(g ->> 'scope', 'none'),
    (select auth.uid())
  from jsonb_array_elements(coalesce(p_grants, '[]'::jsonb)) g;
end;
$$;

create or replace function public.set_subject_grants(
  p_subject_type text,
  p_department_id uuid,
  p_user_id uuid,
  p_grants jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  v_org := public.current_organization_id();

  if v_org is null or not public.has_full_capability('permissions.manage') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_subject_type not in ('team', 'team_manager', 'user') then
    raise exception 'invalid_subject' using errcode = '22023';
  end if;

  delete from public.access_grants
  where organization_id = v_org
    and subject_type = p_subject_type
    and department_id is not distinct from p_department_id
    and user_id is not distinct from p_user_id;

  insert into public.access_grants
    (organization_id, subject_type, department_id, user_id, capability,
     category_id, mode, scope, created_by)
  select
    v_org,
    p_subject_type,
    p_department_id,
    p_user_id,
    g ->> 'capability',
    nullif(g ->> 'category_id', '')::uuid,
    coalesce(g ->> 'mode', 'grant'),
    coalesce(g ->> 'scope', 'none'),
    (select auth.uid())
  from jsonb_array_elements(coalesce(p_grants, '[]'::jsonb)) g;
end;
$$;

revoke all on function public.set_role_grants(text, jsonb) from public;
revoke all on function public.set_role_grants(text, jsonb) from anon;
grant execute on function public.set_role_grants(text, jsonb) to authenticated;

revoke all on function public.set_subject_grants(text, uuid, uuid, jsonb)
  from public;
revoke all on function public.set_subject_grants(text, uuid, uuid, jsonb)
  from anon;
grant execute on function public.set_subject_grants(text, uuid, uuid, jsonb)
  to authenticated;

create or replace function public.set_main_org_event(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_org uuid;
begin
  v_org := public.current_organization_id();

  if v_org is null
    or not public.has_full_capability('org.events.manage') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  update public.org_events
  set is_main = false
  where organization_id = v_org
    and is_main
    and id <> p_id;

  update public.org_events
  set is_main = true
  where organization_id = v_org
    and id = p_id;
end;
$$;

-- Grant/category validation now checks the org too.
create or replace function public.validate_access_grant()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_capability public.access_capabilities%rowtype;
  v_category public.access_categories%rowtype;
begin
  select * into v_capability
  from public.access_capabilities
  where key = new.capability;

  if not found then
    raise exception 'unknown_capability' using errcode = '22023';
  end if;

  if not (new.scope = any(v_capability.scopes)) then
    raise exception 'invalid_scope_for_capability' using errcode = '22023';
  end if;

  if new.organization_id is null then
    raise exception 'organization_required' using errcode = '22023';
  end if;

  if new.department_id is not null and not exists (
    select 1
    from public.departments d
    where d.id = new.department_id
      and d.organization_id = new.organization_id
  ) then
    raise exception 'department_organization_mismatch' using errcode = '22023';
  end if;

  if new.category_id is not null then
    if v_capability.category_module is null then
      raise exception 'capability_not_category_aware' using errcode = '22023';
    end if;

    select * into v_category
    from public.access_categories
    where id = new.category_id;

    if not found
      or v_category.module <> v_capability.category_module
      or v_category.organization_id <> new.organization_id then
      raise exception 'category_module_mismatch' using errcode = '22023';
    end if;
  end if;

  if new.subject_type = 'role' and new.mode = 'deny' then
    raise exception 'role_deny_not_supported' using errcode = '22023';
  end if;

  return new;
end;
$$;

-- Categories are per org now.
create or replace function public.effective_access_for(p_user_id uuid)
returns table (capability text, category_id uuid, scope text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.key, null::uuid, public.effective_scope(c.key, null, p_user_id)
  from public.access_capabilities c
  where public.has_full_capability('permissions.manage')
     or p_user_id = (select auth.uid())
  union all
  select c.key, cat.id, public.effective_scope(c.key, cat.id, p_user_id)
  from public.access_capabilities c
  join public.access_categories cat
    on cat.module = c.category_module
   and cat.is_active
   and cat.organization_id = public.current_organization_id()
  where c.category_module is not null
    and (
      public.has_full_capability('permissions.manage')
      or p_user_id = (select auth.uid())
    );
$$;

-- Org capability probe delegates to the org-aware resolver.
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
    when p_organization_id <> public.current_organization_id() then 'none'
    else public.capability_scope(p_capability)
  end;
$$;

-- Slug -> org resolution for the `[org]` layout. Security definer so it works
-- before an org header exists; it only returns orgs the caller belongs to.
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
    and m.user_id = (select auth.uid())
  limit 1;
$$;

revoke all on function public.my_organization_by_slug(text) from public;
revoke all on function public.my_organization_by_slug(text) from anon;
grant execute on function public.my_organization_by_slug(text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 5. RLS: every tenant policy gets the org boundary
-- ---------------------------------------------------------------------------
-- profiles stay global identity rows; the scoped select/update policies make
-- sure only people who are members of the current org are visible/writable.
drop policy if exists "profiles_select_scoped" on public.profiles;
create policy "profiles_select_scoped"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or public.can_view_user(id, 'users.view')
);

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
on public.profiles for update to authenticated
using (
  public.has_full_capability('users.manage')
  and exists (
    select 1
    from public.organization_members m
    where m.organization_id = public.current_organization_id()
      and m.user_id = profiles.id
  )
)
with check (
  public.has_full_capability('users.manage')
  and exists (
    select 1
    from public.organization_members m
    where m.organization_id = public.current_organization_id()
      and m.user_id = profiles.id
  )
);

-- departments
drop policy if exists "departments_select_authenticated" on public.departments;
create policy "departments_select_authenticated"
on public.departments for select to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "departments_write_owner" on public.departments;
create policy "departments_write_owner"
on public.departments for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.is_owner()
)
with check (
  organization_id = public.current_organization_id()
  and public.is_owner()
);

drop policy if exists "departments_write_permissions" on public.departments;
create policy "departments_write_permissions"
on public.departments for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('teams.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('teams.manage')
);

-- app_settings
drop policy if exists "app_settings_select_authenticated" on public.app_settings;
create policy "app_settings_select_authenticated"
on public.app_settings for select to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "app_settings_write_admin" on public.app_settings;
create policy "app_settings_write_admin"
on public.app_settings for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('menu.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('menu.manage')
);

-- weekly_menu (category-scoped visibility, org boundary)
drop policy if exists "weekly_menu_select_authenticated" on public.weekly_menu;
drop policy if exists "weekly_menu_select_scoped" on public.weekly_menu;
create policy "weekly_menu_select_scoped"
on public.weekly_menu for select to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    public.category_scope('lunch.view', category_id) <> 'none'
    or public.category_scope('menu.manage', category_id) <> 'none'
    or public.category_scope('reports.lunch', category_id) <> 'none'
  )
);

drop policy if exists "weekly_menu_write_admin" on public.weekly_menu;
create policy "weekly_menu_write_admin"
on public.weekly_menu for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('menu.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('menu.manage')
);

-- menu_overrides (category-scoped visibility, org boundary)
drop policy if exists "menu_overrides_select_authenticated" on public.menu_overrides;
drop policy if exists "menu_overrides_select_scoped" on public.menu_overrides;
create policy "menu_overrides_select_scoped"
on public.menu_overrides for select to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    public.category_scope('lunch.view', category_id) <> 'none'
    or public.category_scope('menu.manage', category_id) <> 'none'
  )
);

drop policy if exists "menu_overrides_write_admin" on public.menu_overrides;
create policy "menu_overrides_write_admin"
on public.menu_overrides for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('menu.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('menu.manage')
);

-- lunch_reservations
drop policy if exists "reservations_select_self_or_admin" on public.lunch_reservations;
drop policy if exists "reservations_select_self_or_staff" on public.lunch_reservations;
drop policy if exists "reservations_select_scoped" on public.lunch_reservations;
create policy "reservations_select_scoped"
on public.lunch_reservations for select to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    user_id = (select auth.uid())
    or (
      public.can_view_user(user_id, 'reports.lunch')
      and public.can_view_category(
        'reports.lunch',
        public.lunch_day_category(service_date)
      )
    )
  )
);

drop policy if exists "reservations_insert_self" on public.lunch_reservations;
create policy "reservations_insert_self"
on public.lunch_reservations for insert to authenticated
with check (
  organization_id = public.current_organization_id()
  and user_id = (select auth.uid())
  and (
    public.can_reserve(service_date)
    or (
      public.has_full_capability('lunch.manage')
      and public.can_manage_reservation_day(service_date)
    )
  )
);

drop policy if exists "reservations_insert_staff" on public.lunch_reservations;
create policy "reservations_insert_staff"
on public.lunch_reservations for insert to authenticated
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('lunch.manage')
  and public.can_manage_reservation_day(service_date)
);

drop policy if exists "reservations_insert_scoped_staff" on public.lunch_reservations;
create policy "reservations_insert_scoped_staff"
on public.lunch_reservations for insert to authenticated
with check (
  organization_id = public.current_organization_id()
  and (
    public.has_full_capability('lunch.manage')
    or public.has_capability('reports.lunch')
  )
  and public.can_view_user(user_id, 'reports.lunch')
  and public.can_manage_reservation_day(service_date)
);

drop policy if exists "reservations_delete_self" on public.lunch_reservations;
create policy "reservations_delete_self"
on public.lunch_reservations for delete to authenticated
using (
  organization_id = public.current_organization_id()
  and user_id = (select auth.uid())
  and service_date >= public.today_tehran()
);

drop policy if exists "reservations_delete_admin" on public.lunch_reservations;
create policy "reservations_delete_admin"
on public.lunch_reservations for delete to authenticated
using (
  organization_id = public.current_organization_id()
  and public.is_admin()
);

drop policy if exists "reservations_delete_staff" on public.lunch_reservations;
create policy "reservations_delete_staff"
on public.lunch_reservations for delete to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('lunch.manage')
);

drop policy if exists "reservations_delete_scoped_staff" on public.lunch_reservations;
create policy "reservations_delete_scoped_staff"
on public.lunch_reservations for delete to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_capability('reports.lunch')
  and public.can_view_user(user_id, 'reports.lunch')
);

-- lunch_guests
drop policy if exists "lunch_guests_select_staff" on public.lunch_guests;
create policy "lunch_guests_select_staff"
on public.lunch_guests for select to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_category(
    'reports.lunch',
    public.lunch_day_category(service_date)
  )
);

drop policy if exists "lunch_guests_insert_staff" on public.lunch_guests;
create policy "lunch_guests_insert_staff"
on public.lunch_guests for insert to authenticated
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('lunch.manage')
  and public.can_view_category(
    'lunch.view',
    public.lunch_day_category(service_date)
  )
  and service_date >= public.today_tehran()
  and (service_date > public.today_tehran() or public.before_lunch_cutoff())
  and service_date <= public.today_tehran() + coalesce(
    (
      select max_advance_days
      from public.app_settings
      where id = 1
        and organization_id = public.current_organization_id()
    ),
    14
  )
  and public.service_weekday(service_date) <> 6
  and not exists (
    select 1
    from public.menu_overrides o
    where o.service_date = lunch_guests.service_date
      and o.organization_id = public.current_organization_id()
      and o.is_closed
  )
);

drop policy if exists "lunch_guests_delete_staff" on public.lunch_guests;
create policy "lunch_guests_delete_staff"
on public.lunch_guests for delete to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('lunch.manage')
);

-- services (category-scoped visibility, org boundary)
drop policy if exists "services_select_authenticated" on public.services;
drop policy if exists "services_select_scoped" on public.services;
create policy "services_select_scoped"
on public.services for select to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    public.category_scope('services.view', category_id) <> 'none'
    or public.category_scope('services.manage', category_id) <> 'none'
    or public.category_scope('reports.services', category_id) <> 'none'
  )
);

drop policy if exists "services_write_manager" on public.services;
create policy "services_write_manager"
on public.services for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('services.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('services.manage')
);

-- service_orders
drop policy if exists "service_orders_select_scoped" on public.service_orders;
create policy "service_orders_select_scoped"
on public.service_orders for select to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    user_id = (select auth.uid())
    or (
      public.can_view_user(user_id, 'reports.services')
      and public.can_view_service(service_id, 'reports.services')
    )
  )
);

drop policy if exists "service_orders_insert_self" on public.service_orders;
create policy "service_orders_insert_self"
on public.service_orders for insert to authenticated
with check (
  organization_id = public.current_organization_id()
  and user_id = (select auth.uid())
  and public.can_order_service(service_id)
);

drop policy if exists "service_orders_update_self" on public.service_orders;
create policy "service_orders_update_self"
on public.service_orders for update to authenticated
using (
  organization_id = public.current_organization_id()
  and user_id = (select auth.uid())
)
with check (
  organization_id = public.current_organization_id()
  and user_id = (select auth.uid())
);

drop policy if exists "service_orders_delete_self" on public.service_orders;
create policy "service_orders_delete_self"
on public.service_orders for delete to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    user_id = (select auth.uid())
    or public.has_full_capability('services.manage')
  )
);

-- digital_settings
drop policy if exists "digital_settings_select_authenticated" on public.digital_settings;
create policy "digital_settings_select_authenticated"
on public.digital_settings for select to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "digital_settings_write_manager" on public.digital_settings;
create policy "digital_settings_write_manager"
on public.digital_settings for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('digital.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('digital.manage')
);

-- v2ray_quotas
drop policy if exists "v2ray_quotas_select_scoped" on public.v2ray_quotas;
create policy "v2ray_quotas_select_scoped"
on public.v2ray_quotas for select to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    user_id = (select auth.uid())
    or public.can_view_user(user_id, 'digital.manage')
  )
);

drop policy if exists "v2ray_quotas_write_scoped" on public.v2ray_quotas;
create policy "v2ray_quotas_write_scoped"
on public.v2ray_quotas for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_user(user_id, 'digital.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.can_view_user(user_id, 'digital.manage')
);

-- v2ray_configs
drop policy if exists "v2ray_configs_select_scoped" on public.v2ray_configs;
create policy "v2ray_configs_select_scoped"
on public.v2ray_configs for select to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    user_id = (select auth.uid())
    or public.can_view_user(user_id, 'digital.manage')
  )
);

-- access_categories
drop policy if exists "access_categories_select_authenticated" on public.access_categories;
create policy "access_categories_select_authenticated"
on public.access_categories for select to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "access_categories_write_permissions" on public.access_categories;
create policy "access_categories_write_permissions"
on public.access_categories for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('permissions.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('permissions.manage')
);

-- access_grants
drop policy if exists "access_grants_select_permissions" on public.access_grants;
create policy "access_grants_select_permissions"
on public.access_grants for select to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('permissions.manage')
);

drop policy if exists "access_grants_write_permissions" on public.access_grants;
create policy "access_grants_write_permissions"
on public.access_grants for all to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('permissions.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('permissions.manage')
);

-- org_board_posts
drop policy if exists "org_board_posts_select" on public.org_board_posts;
create policy "org_board_posts_select"
on public.org_board_posts for select to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_capability('org.board.view')
);

drop policy if exists "org_board_posts_insert" on public.org_board_posts;
create policy "org_board_posts_insert"
on public.org_board_posts for insert to authenticated
with check (
  organization_id = public.current_organization_id()
  and public.has_capability('org.board.post')
  and author_id = (select auth.uid())
  and not is_pinned
  and pinned_at is null
  and pinned_by is null
);

drop policy if exists "org_board_posts_update" on public.org_board_posts;
create policy "org_board_posts_update"
on public.org_board_posts for update to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    public.has_full_capability('org.board.manage')
    or (
      public.has_capability('org.board.post')
      and author_id = (select auth.uid())
      and not is_pinned
    )
  )
)
with check (
  organization_id = public.current_organization_id()
  and (
    public.has_full_capability('org.board.manage')
    or (
      public.has_capability('org.board.post')
      and author_id = (select auth.uid())
      and not is_pinned
    )
  )
);

drop policy if exists "org_board_posts_delete" on public.org_board_posts;
create policy "org_board_posts_delete"
on public.org_board_posts for delete to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    public.has_full_capability('org.board.manage')
    or (
      public.has_capability('org.board.post')
      and author_id = (select auth.uid())
      and not is_pinned
    )
  )
);

-- org_events
drop policy if exists "org_events_select" on public.org_events;
create policy "org_events_select"
on public.org_events for select to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_capability('org.board.view')
);

drop policy if exists "org_events_insert" on public.org_events;
create policy "org_events_insert"
on public.org_events for insert to authenticated
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('org.events.manage')
);

drop policy if exists "org_events_update" on public.org_events;
create policy "org_events_update"
on public.org_events for update to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('org.events.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('org.events.manage')
);

drop policy if exists "org_events_delete" on public.org_events;
create policy "org_events_delete"
on public.org_events for delete to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('org.events.manage')
);

-- ---------------------------------------------------------------------------
-- Verification (run after `db push`):
--
--   -- row counts unchanged per table for kourosh-pars
--   select count(*) from public.lunch_reservations;
--   -- no tenant row without an org
--   select count(*) from public.services where organization_id is null; -- 0
--   -- per-org settings are one row each
--   select organization_id, count(*) from public.app_settings group by 1;
--   -- a second org sees zero rows:
--   --   set local request.headers =
--   --     '{"x-organization-id":"<other-org-uuid>"}';
--   --   select count(*) from public.lunch_reservations; -- 0
-- ---------------------------------------------------------------------------
