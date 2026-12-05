-- Projects foundation (dashboard_plans.md Phase 1) plus the simple todo list
-- that powers the work dashboard.
--
-- Visibility has two modes and they can be combined:
--   * whole teams  -> project_members.department_id
--   * individuals  -> project_members.user_id
-- Row access is resolved by `can_view_project()`:
--   * the creator and direct/team members always see the project;
--   * a manager with `projects.view = team` also sees projects that involve
--     their managed teams (including projects their team members are in);
--   * `projects.view = all` (CEO/admin/owner) sees every project in the org.
-- Project creation is open to anyone with `projects.view`; the creator becomes
-- the project owner. `projects.manage = all` can manage every project.

-- ---------------------------------------------------------------------------
-- 1. capabilities
-- ---------------------------------------------------------------------------
insert into public.access_capabilities
  (key, group_key, sort_order, scopes, category_module)
values
  ('projects.view', 'projects', 10,
    array['none', 'self', 'team', 'all'], null),
  ('projects.manage', 'projects', 20,
    array['none', 'all'], null)
on conflict (key) do update
set group_key = excluded.group_key,
    sort_order = excluded.sort_order,
    scopes = excluded.scopes,
    category_module = excluded.category_module;

insert into public.access_grants (
  organization_id, subject_type, role, capability, mode, scope
)
select
  o.id,
  'role',
  defaults.role,
  defaults.capability,
  'grant',
  defaults.scope
from public.organizations o
cross join (values
  ('employee', 'projects.view', 'self'),
  ('manager', 'projects.view', 'team'),
  ('ceo', 'projects.view', 'all'),
  ('admin', 'projects.view', 'all'),
  ('admin', 'projects.manage', 'all')
) as defaults (role, capability, scope)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. tables
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  name text not null
    check (char_length(btrim(name)) between 2 and 120),
  description text
    check (description is null or char_length(description) <= 2000),
  color text not null default '#0f766e'
    check (color ~ '^#[0-9a-f]{6}$'),
  icon text not null default '📁'
    check (char_length(icon) between 1 and 16),
  status text not null default 'active'
    check (status in ('active', 'archived')),
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.projects is
  'Projects visible to direct members, whole teams, the creator, team managers and org-wide viewers.';

create index if not exists projects_org_status_idx
  on public.projects (organization_id, status, updated_at desc);
create index if not exists projects_org_creator_idx
  on public.projects (organization_id, created_by);

drop trigger if exists projects_org_guard on public.projects;
create trigger projects_org_guard
before insert or update on public.projects
for each row execute function public.set_row_organization();

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch
before update on public.projects
for each row execute function public.touch_updated_at();

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid not null
    references public.projects (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint project_members_subject_check check (
    (user_id is not null and department_id is null)
    or (user_id is null and department_id is not null)
  )
);

comment on table public.project_members is
  'Either one individual (user_id) or one whole team (department_id) added to a project.';

create index if not exists project_members_project_idx
  on public.project_members (project_id, created_at);
create index if not exists project_members_department_idx
  on public.project_members (organization_id, department_id);
create unique index if not exists project_members_project_user_key
  on public.project_members (project_id, user_id)
  where user_id is not null;
create unique index if not exists project_members_project_team_key
  on public.project_members (project_id, department_id)
  where department_id is not null;

drop trigger if exists project_members_org_guard on public.project_members;
create trigger project_members_org_guard
before insert or update on public.project_members
for each row execute function public.set_row_organization();

create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid not null
    references public.projects (id) on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 2 and 200),
  description text
    check (description is null or char_length(description) <= 4000),
  status text not null default 'todo'
    check (status in ('todo', 'doing', 'done')),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high', 'urgent')),
  assignee_id uuid references public.profiles (id) on delete set null,
  due_date date,
  position integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.project_tasks is
  'Simple todo rows inside a project; boards and richer cards arrive in Phase 2–3.';

create index if not exists project_tasks_project_idx
  on public.project_tasks (organization_id, project_id, status, position);
create index if not exists project_tasks_assignee_idx
  on public.project_tasks (organization_id, assignee_id, status, due_date);
create index if not exists project_tasks_due_idx
  on public.project_tasks (organization_id, due_date);

drop trigger if exists project_tasks_org_guard on public.project_tasks;
create trigger project_tasks_org_guard
before insert or update on public.project_tasks
for each row execute function public.set_row_organization();

create or replace function public.project_tasks_sync()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.organization_id := old.organization_id;
    -- Authorship drives delete rights, so it must not be reassigned.
    new.created_by := old.created_by;
    if new.project_id <> old.project_id then
      raise exception 'task_project_locked' using errcode = '22023';
    end if;
  end if;

  if new.status = 'done' then
    new.completed_at := coalesce(new.completed_at, now());
  else
    new.completed_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists project_tasks_sync on public.project_tasks;
create trigger project_tasks_sync
before insert or update on public.project_tasks
for each row execute function public.project_tasks_sync();

drop trigger if exists project_tasks_touch on public.project_tasks;
create trigger project_tasks_touch
before update on public.project_tasks
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 3. access helpers
-- ---------------------------------------------------------------------------
create or replace function public.can_view_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and p.organization_id = public.current_organization_id()
      and (
        public.has_capability('projects.view')
        or public.has_full_capability('projects.manage')
      )
      and (
        p.created_by = (select auth.uid())
        or public.has_full_capability('projects.manage')
        or public.capability_scope('projects.view') = 'all'
        or exists (
          select 1
          from public.project_members m
          where m.project_id = p.id
            and (
              m.user_id = (select auth.uid())
              or (
                m.department_id is not null
                and exists (
                  select 1
                  from public.organization_members om
                  where om.organization_id = p.organization_id
                    and om.user_id = (select auth.uid())
                    and om.status = 'active'
                    and om.department_id = m.department_id
                )
              )
            )
        )
        or (
          public.capability_scope('projects.view') = 'team'
          and (
            exists (
              select 1
              from public.project_members m
              join public.organization_members om
                on om.organization_id = p.organization_id
               and om.user_id = m.user_id
               and om.status = 'active'
              where m.project_id = p.id
                and om.department_id in (
                  select public.team_department_ids()
                )
            )
            or exists (
              select 1
              from public.project_members m
              where m.project_id = p.id
                and m.department_id in (
                  select public.team_department_ids()
                )
            )
          )
        )
      )
  );
$$;

create or replace function public.can_manage_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and p.organization_id = public.current_organization_id()
      and (
        public.has_capability('projects.view')
        or public.has_full_capability('projects.manage')
      )
      and (
        p.created_by = (select auth.uid())
        or public.has_full_capability('projects.manage')
      )
  );
$$;

create or replace function public.project_includes_user(
  p_project_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and p.organization_id = public.current_organization_id()
      and (
        p.created_by = p_user_id
        or exists (
          select 1
          from public.project_members m
          left join public.organization_members om
            on om.organization_id = p.organization_id
           and om.user_id = p_user_id
           and om.status = 'active'
          where m.project_id = p.id
            and (
              m.user_id = p_user_id
              or (
                m.department_id is not null
                and om.department_id = m.department_id
              )
            )
        )
      )
  );
$$;

revoke all on function public.can_view_project(uuid) from public;
revoke all on function public.can_view_project(uuid) from anon;
grant execute on function public.can_view_project(uuid) to authenticated;

revoke all on function public.can_manage_project(uuid) from public;
revoke all on function public.can_manage_project(uuid) from anon;
grant execute on function public.can_manage_project(uuid) to authenticated;

revoke all on function public.project_includes_user(uuid, uuid) from public;
revoke all on function public.project_includes_user(uuid, uuid) from anon;
grant execute on function public.project_includes_user(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.project_tasks enable row level security;

revoke all on table public.projects from anon;
revoke all on table public.project_members from anon;
revoke all on table public.project_tasks from anon;

grant select on table public.projects to authenticated;
grant select on table public.project_members to authenticated;
grant select, insert, update, delete on table public.project_tasks
  to authenticated;

drop policy if exists "projects_select" on public.projects;
create policy "projects_select"
on public.projects
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(id)
);

drop policy if exists "project_members_select" on public.project_members;
create policy "project_members_select"
on public.project_members
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
);

drop policy if exists "project_tasks_select" on public.project_tasks;
create policy "project_tasks_select"
on public.project_tasks
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
);

drop policy if exists "project_tasks_insert" on public.project_tasks;
create policy "project_tasks_insert"
on public.project_tasks
for insert
to authenticated
with check (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
  and created_by = (select auth.uid())
  and (
    assignee_id is null
    or public.project_includes_user(project_id, assignee_id)
  )
);

drop policy if exists "project_tasks_update" on public.project_tasks;
create policy "project_tasks_update"
on public.project_tasks
for update
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
)
with check (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
  and (
    assignee_id is null
    or public.project_includes_user(project_id, assignee_id)
  )
);

drop policy if exists "project_tasks_delete" on public.project_tasks;
create policy "project_tasks_delete"
on public.project_tasks
for delete
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
  and (
    public.can_manage_project(project_id)
    or created_by = (select auth.uid())
  )
);

-- ---------------------------------------------------------------------------
-- 5. project RPCs
-- ---------------------------------------------------------------------------
create or replace function public.create_project(
  p_name text,
  p_description text,
  p_color text,
  p_icon text,
  p_department_ids uuid[] default '{}'::uuid[],
  p_user_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not public.has_capability('projects.view') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_name is null
     or char_length(btrim(p_name)) < 2
     or char_length(p_name) > 120 then
    raise exception 'project_name_invalid' using errcode = '22023';
  end if;

  if p_description is not null and char_length(p_description) > 2000 then
    raise exception 'project_description_too_long' using errcode = '22023';
  end if;

  if p_color is null or p_color !~ '^#[0-9a-f]{6}$' then
    raise exception 'project_color_invalid' using errcode = '22023';
  end if;

  if p_icon is null or char_length(p_icon) not between 1 and 16 then
    raise exception 'project_icon_invalid' using errcode = '22023';
  end if;

  if coalesce(array_length(p_department_ids, 1), 0) > 50
     or coalesce(array_length(p_user_ids, 1), 0) > 200 then
    raise exception 'project_members_too_many' using errcode = '22023';
  end if;

  insert into public.projects (
    organization_id, name, description, color, icon, created_by
  )
  values (
    v_org,
    btrim(p_name),
    nullif(btrim(coalesce(p_description, '')), ''),
    p_color,
    p_icon,
    v_uid
  )
  returning id into v_id;

  -- The creator is always a direct member, so the member list is complete.
  insert into public.project_members (
    organization_id, project_id, user_id, added_by
  )
  values (v_org, v_id, v_uid, v_uid)
  on conflict do nothing;

  insert into public.project_members (
    organization_id, project_id, department_id, added_by
  )
  select v_org, v_id, d.id, v_uid
  from public.departments d
  where d.organization_id = v_org
    and d.id = any(coalesce(p_department_ids, '{}'::uuid[]))
  on conflict do nothing;

  insert into public.project_members (
    organization_id, project_id, user_id, added_by
  )
  select v_org, v_id, om.user_id, v_uid
  from unnest(coalesce(p_user_ids, '{}'::uuid[])) as member(user_id)
  join public.organization_members om
    on om.organization_id = v_org
   and om.user_id = member.user_id
   and om.status = 'active'
  where member.user_id <> v_uid
  on conflict do nothing;

  return v_id;
end;
$$;

create or replace function public.update_project(
  p_id uuid,
  p_name text,
  p_description text,
  p_color text,
  p_icon text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
begin
  if v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not public.can_manage_project(p_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_name is null
     or char_length(btrim(p_name)) < 2
     or char_length(p_name) > 120 then
    raise exception 'project_name_invalid' using errcode = '22023';
  end if;

  if p_description is not null and char_length(p_description) > 2000 then
    raise exception 'project_description_too_long' using errcode = '22023';
  end if;

  if p_color is null or p_color !~ '^#[0-9a-f]{6}$' then
    raise exception 'project_color_invalid' using errcode = '22023';
  end if;

  if p_icon is null or char_length(p_icon) not between 1 and 16 then
    raise exception 'project_icon_invalid' using errcode = '22023';
  end if;

  update public.projects
  set name = btrim(p_name),
      description = nullif(btrim(coalesce(p_description, '')), ''),
      color = p_color,
      icon = p_icon
  where id = p_id
    and organization_id = v_org;
end;
$$;

create or replace function public.set_project_archived(
  p_id uuid,
  p_archived boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
begin
  if v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not public.can_manage_project(p_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  update public.projects
  set status = case when p_archived then 'archived' else 'active' end,
      archived_at = case when p_archived then now() else null end
  where id = p_id
    and organization_id = v_org;
end;
$$;

create or replace function public.add_project_members(
  p_id uuid,
  p_department_ids uuid[] default '{}'::uuid[],
  p_user_ids uuid[] default '{}'::uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not public.can_manage_project(p_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if coalesce(array_length(p_department_ids, 1), 0) > 50
     or coalesce(array_length(p_user_ids, 1), 0) > 200 then
    raise exception 'project_members_too_many' using errcode = '22023';
  end if;

  insert into public.project_members (
    organization_id, project_id, department_id, added_by
  )
  select v_org, p_id, d.id, v_uid
  from public.departments d
  where d.organization_id = v_org
    and d.id = any(coalesce(p_department_ids, '{}'::uuid[]))
  on conflict do nothing;

  insert into public.project_members (
    organization_id, project_id, user_id, added_by
  )
  select v_org, p_id, om.user_id, v_uid
  from unnest(coalesce(p_user_ids, '{}'::uuid[])) as member(user_id)
  join public.organization_members om
    on om.organization_id = v_org
   and om.user_id = member.user_id
   and om.status = 'active'
  on conflict do nothing;
end;
$$;

create or replace function public.remove_project_member(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_project_id uuid;
  v_user_id uuid;
  v_creator uuid;
begin
  if v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select m.project_id, m.user_id
  into v_project_id, v_user_id
  from public.project_members m
  where m.id = p_member_id
    and m.organization_id = v_org;

  if v_project_id is null then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  if not public.can_manage_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  select p.created_by
  into v_creator
  from public.projects p
  where p.id = v_project_id;

  if v_user_id is not null and v_user_id = v_creator then
    raise exception 'creator_member' using errcode = 'P0001';
  end if;

  delete from public.project_members
  where id = p_member_id
    and organization_id = v_org;

  -- People who lost access through this removal must not stay assigned.
  update public.project_tasks t
  set assignee_id = null
  where t.project_id = v_project_id
    and t.assignee_id is not null
    and not public.project_includes_user(v_project_id, t.assignee_id);
end;
$$;

revoke all on function public.create_project(
  text, text, text, text, uuid[], uuid[]
) from public;
revoke all on function public.create_project(
  text, text, text, text, uuid[], uuid[]
) from anon;
grant execute on function public.create_project(
  text, text, text, text, uuid[], uuid[]
) to authenticated;

revoke all on function public.update_project(
  uuid, text, text, text, text
) from public;
revoke all on function public.update_project(
  uuid, text, text, text, text
) from anon;
grant execute on function public.update_project(
  uuid, text, text, text, text
) to authenticated;

revoke all on function public.set_project_archived(uuid, boolean)
  from public;
revoke all on function public.set_project_archived(uuid, boolean)
  from anon;
grant execute on function public.set_project_archived(uuid, boolean)
  to authenticated;

revoke all on function public.add_project_members(
  uuid, uuid[], uuid[]
) from public;
revoke all on function public.add_project_members(
  uuid, uuid[], uuid[]
) from anon;
grant execute on function public.add_project_members(
  uuid, uuid[], uuid[]
) to authenticated;

revoke all on function public.remove_project_member(uuid) from public;
revoke all on function public.remove_project_member(uuid) from anon;
grant execute on function public.remove_project_member(uuid)
  to authenticated;

-- Verification:
--   select key, scopes from public.access_capabilities where group_key = 'projects';
--   select role, capability, scope from public.access_grants
--   where capability like 'projects.%' and subject_type = 'role';
--   -- as a manager: team members' projects are visible, other teams are not.
--   select name from public.projects;
