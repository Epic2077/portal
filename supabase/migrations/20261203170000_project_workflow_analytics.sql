-- Configurable project workflow, task assignments, time tracking and analytics
-- history. The existing todo/doing/done values remain semantic states; columns
-- determine the visible workflow step while preserving existing filters/RLS.

-- ---------------------------------------------------------------------------
-- 1. priorities and project columns
-- ---------------------------------------------------------------------------
alter table public.project_tasks
  drop constraint if exists project_tasks_priority_check;

update public.project_tasks
set priority = case priority
  when 'urgent' then 'force'
  when 'high' then 'very_important'
  when 'low' then 'not_important'
  else 'normal'
end;

alter table public.project_tasks
  add constraint project_tasks_priority_check
  check (priority in (
    'force',
    'very_important',
    'important',
    'normal',
    'not_so_important',
    'not_important',
    'lowest'
  ));

create table if not exists public.project_columns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid not null
    references public.projects (id) on delete cascade,
  name text not null
    check (char_length(btrim(name)) between 1 and 50),
  workflow_status text not null
    check (workflow_status in ('todo', 'doing', 'done')),
  position integer not null default 0
    check (position >= 0),
  is_default boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.project_columns is
  'Ordered workflow columns for a project. workflow_status keeps task analytics and open/done semantics stable.';

create unique index if not exists project_columns_project_name_key
  on public.project_columns (project_id, lower(name));
create unique index if not exists project_columns_default_status_key
  on public.project_columns (project_id, workflow_status)
  where is_default;
create index if not exists project_columns_project_position_idx
  on public.project_columns (organization_id, project_id, position);

create or replace function public.project_columns_sync()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_org uuid;
begin
  if tg_op = 'UPDATE' and new.project_id <> old.project_id then
    raise exception 'project_column_project_locked' using errcode = '22023';
  end if;

  select p.organization_id
  into v_org
  from public.projects p
  where p.id = new.project_id;

  if v_org is null then
    raise exception 'project_not_found' using errcode = 'P0002';
  end if;

  if v_org <> public.current_organization_id() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  new.organization_id := v_org;
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.name := btrim(new.name);
  return new;
end;
$$;

drop trigger if exists project_columns_sync on public.project_columns;
create trigger project_columns_sync
before insert or update on public.project_columns
for each row execute function public.project_columns_sync();

drop trigger if exists project_columns_touch on public.project_columns;
create trigger project_columns_touch
before update on public.project_columns
for each row execute function public.touch_updated_at();

create or replace function public.project_columns_seed_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.project_columns (
    organization_id, project_id, name, workflow_status, position,
    is_default, created_by
  )
  values
    (new.organization_id, new.id, 'برای انجام', 'todo', 0, true, new.created_by),
    (new.organization_id, new.id, 'در حال انجام', 'doing', 1, true, new.created_by),
    (new.organization_id, new.id, 'انجام شده', 'done', 2, true, new.created_by)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists projects_seed_columns on public.projects;
create trigger projects_seed_columns
after insert on public.projects
for each row execute function public.project_columns_seed_defaults();

insert into public.project_columns (
  organization_id, project_id, name, workflow_status, position,
  is_default, created_by
)
select
  p.organization_id,
  p.id,
  defaults.name,
  defaults.workflow_status,
  defaults.position,
  true,
  p.created_by
from public.projects p
cross join (values
  ('برای انجام', 'todo', 0),
  ('در حال انجام', 'doing', 1),
  ('انجام شده', 'done', 2)
) as defaults (name, workflow_status, position)
on conflict do nothing;

alter table public.project_tasks
  add column if not exists column_id uuid;
alter table public.project_tasks
  add column if not exists due_time time;

update public.project_tasks t
set column_id = c.id
from public.project_columns c
where c.project_id = t.project_id
  and c.is_default
  and c.workflow_status = t.status
  and t.column_id is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'project_tasks_column_id_fkey'
      and conrelid = 'public.project_tasks'::regclass
  ) then
    alter table public.project_tasks
      add constraint project_tasks_column_id_fkey
      foreign key (column_id)
      references public.project_columns (id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'project_tasks_due_time_requires_date'
      and conrelid = 'public.project_tasks'::regclass
  ) then
    alter table public.project_tasks
      add constraint project_tasks_due_time_requires_date
      check (due_time is null or due_date is not null);
  end if;
end;
$$;

alter table public.project_tasks
  alter column column_id set not null;

create index if not exists project_tasks_column_position_idx
  on public.project_tasks (organization_id, project_id, column_id, position);

create or replace function public.project_tasks_sync()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_column_status text;
  v_default_column uuid;
begin
  if tg_op = 'UPDATE' then
    new.organization_id := old.organization_id;
    new.created_by := old.created_by;
    if new.project_id <> old.project_id then
      raise exception 'task_project_locked' using errcode = '22023';
    end if;
  end if;

  if tg_op = 'INSERT' and new.column_id is null then
    select c.id
    into v_default_column
    from public.project_columns c
    where c.project_id = new.project_id
      and c.is_default
      and c.workflow_status = new.status;

    if v_default_column is null then
      raise exception 'project_default_column_missing' using errcode = 'P0002';
    end if;
    new.column_id := v_default_column;
  elsif tg_op = 'UPDATE'
        and new.status is distinct from old.status
        and new.column_id is not distinct from old.column_id then
    select c.id
    into v_default_column
    from public.project_columns c
    where c.project_id = new.project_id
      and c.is_default
      and c.workflow_status = new.status;

    if v_default_column is null then
      raise exception 'project_default_column_missing' using errcode = 'P0002';
    end if;
    new.column_id := v_default_column;
  end if;

  select c.workflow_status
  into v_column_status
  from public.project_columns c
  where c.id = new.column_id
    and c.project_id = new.project_id;

  if v_column_status is null then
    raise exception 'project_column_invalid' using errcode = '22023';
  end if;
  new.status := v_column_status;

  if new.due_date is null then
    new.due_time := null;
  end if;

  if new.status = 'done' then
    new.completed_at := coalesce(new.completed_at, now());
  else
    new.completed_at := null;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. task assignments and immutable event history
-- ---------------------------------------------------------------------------
create table if not exists public.project_task_events (
  id bigint generated by default as identity primary key,
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  task_id uuid,
  actor_id uuid references public.profiles (id) on delete set null,
  event_type text not null,
  from_status text,
  to_status text,
  from_column_id uuid,
  to_column_id uuid,
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default clock_timestamp()
);

comment on table public.project_task_events is
  'Append-only project/task activity snapshots for future workflow and cycle-time analytics.';

create index if not exists project_task_events_project_task_time_idx
  on public.project_task_events (organization_id, project_id, task_id, occurred_at desc);
create index if not exists project_task_events_type_time_idx
  on public.project_task_events (organization_id, event_type, occurred_at desc);

create table if not exists public.project_task_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid not null
    references public.projects (id) on delete cascade,
  task_id uuid not null
    references public.project_tasks (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint project_task_members_subject_check check (
    (user_id is not null and department_id is null)
    or (user_id is null and department_id is not null)
  )
);

comment on table public.project_task_members is
  'Direct people and whole-team assignments on a task; assignment scope must be included in the parent project.';

create index if not exists project_task_members_project_idx
  on public.project_task_members (organization_id, project_id, task_id);
create index if not exists project_task_members_user_idx
  on public.project_task_members (organization_id, user_id, task_id)
  where user_id is not null;
create index if not exists project_task_members_team_idx
  on public.project_task_members (organization_id, department_id, task_id)
  where department_id is not null;
create unique index if not exists project_task_members_task_user_key
  on public.project_task_members (task_id, user_id)
  where user_id is not null;
create unique index if not exists project_task_members_task_team_key
  on public.project_task_members (task_id, department_id)
  where department_id is not null;

create or replace function public.project_task_members_sync()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_org uuid;
  v_project_id uuid;
begin
  if tg_op = 'UPDATE' and new.task_id <> old.task_id then
    raise exception 'task_member_task_locked' using errcode = '22023';
  end if;

  select t.organization_id, t.project_id
  into v_org, v_project_id
  from public.project_tasks t
  where t.id = new.task_id;

  if v_project_id is null then
    raise exception 'task_not_found' using errcode = 'P0002';
  end if;
  if v_org <> public.current_organization_id() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  new.organization_id := v_org;
  new.project_id := v_project_id;
  if tg_op = 'UPDATE' then
    new.added_by := old.added_by;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists project_task_members_sync on public.project_task_members;
create trigger project_task_members_sync
before insert or update on public.project_task_members
for each row execute function public.project_task_members_sync();

-- Preserve the existing single-assignee field as the primary direct assignee
-- while moving all assignments into the analytics-friendly membership table.
insert into public.project_task_members (
  organization_id, project_id, task_id, user_id, added_by
)
select
  t.organization_id, t.project_id, t.id, t.assignee_id, t.created_by
from public.project_tasks t
where t.assignee_id is not null
  and public.project_includes_user(t.project_id, t.assignee_id)
on conflict do nothing;

create or replace function public.project_task_events_capture()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_type text;
  v_org uuid;
  v_project_id uuid;
  v_task_id uuid;
  v_actor uuid;
  v_from_status text;
  v_to_status text;
  v_from_column uuid;
  v_to_column uuid;
  v_payload jsonb;
begin
  if tg_op = 'INSERT' then
    v_event_type := 'task_created';
    v_org := new.organization_id;
    v_project_id := new.project_id;
    v_task_id := new.id;
    v_actor := coalesce((select auth.uid()), new.created_by);
    v_to_status := new.status;
    v_to_column := new.column_id;
    v_payload := jsonb_build_object(
      'title', new.title,
      'priority', new.priority,
      'due_date', new.due_date,
      'due_time', new.due_time
    );
  elsif tg_op = 'DELETE' then
    v_event_type := 'task_deleted';
    v_org := old.organization_id;
    v_project_id := old.project_id;
    v_task_id := old.id;
    v_actor := coalesce((select auth.uid()), old.created_by);
    v_from_status := old.status;
    v_from_column := old.column_id;
    v_payload := jsonb_build_object(
      'title', old.title,
      'priority', old.priority,
      'due_date', old.due_date,
      'due_time', old.due_time
    );
  else
    if new.status is distinct from old.status
       or new.column_id is distinct from old.column_id then
      v_event_type := 'task_moved';
    elsif new.priority is distinct from old.priority then
      v_event_type := 'priority_changed';
    elsif new.assignee_id is distinct from old.assignee_id then
      v_event_type := 'assignee_changed';
    elsif new.due_date is distinct from old.due_date
       or new.due_time is distinct from old.due_time then
      v_event_type := 'deadline_changed';
    elsif new.title is distinct from old.title
       or new.description is distinct from old.description then
      v_event_type := 'task_updated';
    else
      return new;
    end if;

    v_org := new.organization_id;
    v_project_id := new.project_id;
    v_task_id := new.id;
    v_actor := coalesce((select auth.uid()), new.created_by);
    v_from_status := old.status;
    v_to_status := new.status;
    v_from_column := old.column_id;
    v_to_column := new.column_id;
    v_payload := jsonb_build_object(
      'before', jsonb_build_object(
        'title', old.title,
        'description', old.description,
        'priority', old.priority,
        'assignee_id', old.assignee_id,
        'due_date', old.due_date,
        'due_time', old.due_time
      ),
      'after', jsonb_build_object(
        'title', new.title,
        'description', new.description,
        'priority', new.priority,
        'assignee_id', new.assignee_id,
        'due_date', new.due_date,
        'due_time', new.due_time
      )
    );
  end if;

  insert into public.project_task_events (
    organization_id, project_id, task_id, actor_id, event_type,
    from_status, to_status, from_column_id, to_column_id, payload
  )
  values (
    v_org, v_project_id, v_task_id, v_actor, v_event_type,
    v_from_status, v_to_status, v_from_column, v_to_column, v_payload
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists project_tasks_capture_event on public.project_tasks;
create trigger project_tasks_capture_event
after insert or update or delete on public.project_tasks
for each row execute function public.project_task_events_capture();

insert into public.project_task_events (
  organization_id, project_id, task_id, actor_id, event_type,
  to_status, to_column_id, payload, occurred_at
)
select
  t.organization_id, t.project_id, t.id, t.created_by, 'task_backfilled',
  t.status, t.column_id,
  jsonb_build_object(
    'title', t.title,
    'priority', t.priority,
    'due_date', t.due_date,
    'due_time', t.due_time
  ),
  t.created_at
from public.project_tasks t;

create or replace function public.project_task_members_capture_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.project_task_members%rowtype;
begin
  if tg_op = 'DELETE' then
    v_row := old;
  else
    v_row := new;
  end if;

  insert into public.project_task_events (
    organization_id, project_id, task_id, actor_id, event_type, payload
  )
  values (
    v_row.organization_id,
    v_row.project_id,
    v_row.task_id,
    coalesce((select auth.uid()), v_row.added_by),
    case when tg_op = 'DELETE' then 'assignee_removed' else 'assignee_added' end,
    jsonb_build_object('user_id', v_row.user_id, 'department_id', v_row.department_id)
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists project_task_members_capture_event
  on public.project_task_members;
create trigger project_task_members_capture_event
after insert or delete on public.project_task_members
for each row execute function public.project_task_members_capture_event();

create or replace function public.project_members_cleanup_task_assignments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.project_task_members m
  where m.project_id = old.project_id
    and (
      (
        m.user_id is not null
        and not public.project_includes_user(old.project_id, m.user_id)
      )
      or (
        m.department_id is not null
        and not exists (
          select 1
          from public.project_members pm
          where pm.project_id = old.project_id
            and pm.department_id = m.department_id
        )
      )
    );

  update public.project_tasks t
  set assignee_id = (
    select m.user_id
    from public.project_task_members m
    where m.task_id = t.id
      and m.user_id is not null
    order by m.created_at, m.user_id
    limit 1
  )
  where t.project_id = old.project_id
    and t.assignee_id is not null
    and not public.project_includes_user(old.project_id, t.assignee_id);

  return old;
end;
$$;

drop trigger if exists project_members_cleanup_task_assignments
  on public.project_members;
create trigger project_members_cleanup_task_assignments
after delete on public.project_members
for each row execute function public.project_members_cleanup_task_assignments();

-- ---------------------------------------------------------------------------
-- 3. work sessions and project/task event capture
-- ---------------------------------------------------------------------------
create table if not exists public.project_task_time_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  task_id uuid not null,
  user_id uuid references public.profiles (id) on delete set null,
  started_at timestamptz not null default clock_timestamp(),
  stopped_at timestamptz,
  elapsed_seconds bigint not null default 0
    check (elapsed_seconds >= 0),
  created_at timestamptz not null default now(),
  constraint project_task_time_entries_range_check check (
    stopped_at is null or stopped_at >= started_at
  )
);

comment on table public.project_task_time_entries is
  'Append-only work sessions; one active timer per user per organization, with server-recorded elapsed seconds for analytics.';

create unique index if not exists project_task_time_one_running_per_user
  on public.project_task_time_entries (organization_id, user_id)
  where stopped_at is null and user_id is not null;
create index if not exists project_task_time_task_started_idx
  on public.project_task_time_entries (organization_id, task_id, started_at);
create index if not exists project_task_time_user_started_idx
  on public.project_task_time_entries (organization_id, user_id, started_at desc);

create or replace function public.project_task_time_entries_capture_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.project_task_events (
      organization_id, project_id, task_id, actor_id, event_type,
      payload, occurred_at
    )
    values (
      new.organization_id, new.project_id, new.task_id, new.user_id,
      'timer_started',
      jsonb_build_object('time_entry_id', new.id, 'started_at', new.started_at),
      new.started_at
    );
  elsif old.stopped_at is null and new.stopped_at is not null then
    insert into public.project_task_events (
      organization_id, project_id, task_id, actor_id, event_type,
      payload, occurred_at
    )
    values (
      new.organization_id, new.project_id, new.task_id, new.user_id,
      'timer_stopped',
      jsonb_build_object(
        'time_entry_id', new.id,
        'started_at', new.started_at,
        'stopped_at', new.stopped_at,
        'elapsed_seconds', new.elapsed_seconds
      ),
      new.stopped_at
    );
  end if;
  return new;
end;
$$;

drop trigger if exists project_task_time_entries_capture_event
  on public.project_task_time_entries;
create trigger project_task_time_entries_capture_event
after insert or update on public.project_task_time_entries
for each row execute function public.project_task_time_entries_capture_event();

create or replace function public.project_tasks_close_timer_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
begin
  update public.project_task_time_entries e
  set stopped_at = v_now,
      elapsed_seconds = greatest(
        0,
        floor(extract(epoch from (v_now - e.started_at)))::bigint
      )
  where e.task_id = old.id
    and e.organization_id = old.organization_id
    and e.stopped_at is null;
  return old;
end;
$$;

drop trigger if exists project_tasks_close_timer_on_delete
  on public.project_tasks;
create trigger project_tasks_close_timer_on_delete
after delete on public.project_tasks
for each row execute function public.project_tasks_close_timer_on_delete();

-- ---------------------------------------------------------------------------
-- 4. RLS for read-only analytics surfaces
-- ---------------------------------------------------------------------------
alter table public.project_columns enable row level security;
alter table public.project_task_members enable row level security;
alter table public.project_task_events enable row level security;
alter table public.project_task_time_entries enable row level security;

revoke all on table public.project_columns from anon;
revoke all on table public.project_task_members from anon;
revoke all on table public.project_task_events from anon;
revoke all on table public.project_task_time_entries from anon;

grant select on table public.project_columns to authenticated;
grant select on table public.project_task_members to authenticated;
grant select on table public.project_task_events to authenticated;
grant select on table public.project_task_time_entries to authenticated;

drop policy if exists "project_columns_select" on public.project_columns;
create policy "project_columns_select"
on public.project_columns
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
);

drop policy if exists "project_task_members_select"
  on public.project_task_members;
create policy "project_task_members_select"
on public.project_task_members
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
);

drop policy if exists "project_task_events_select"
  on public.project_task_events;
create policy "project_task_events_select"
on public.project_task_events
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and project_id is not null
  and public.can_view_project(project_id)
);

drop policy if exists "project_task_time_entries_select"
  on public.project_task_time_entries;
create policy "project_task_time_entries_select"
on public.project_task_time_entries
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and project_id is not null
  and public.can_view_project(project_id)
);

-- The legacy single-assignee field is maintained from the selected people.
create or replace function public.create_project_task(
  p_project_id uuid,
  p_title text,
  p_description text,
  p_priority text,
  p_column_id uuid,
  p_status text,
  p_due_date date,
  p_due_time time,
  p_user_ids uuid[] default '{}'::uuid[],
  p_department_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_column_id uuid;
  v_column_status text;
  v_task_id uuid;
  v_primary_user uuid;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_view_project(p_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_title is null
     or char_length(btrim(p_title)) < 2
     or char_length(p_title) > 200 then
    raise exception 'task_title_invalid' using errcode = '22023';
  end if;
  if p_description is not null and char_length(p_description) > 4000 then
    raise exception 'task_description_too_long' using errcode = '22023';
  end if;
  if p_priority is null or p_priority not in (
    'force', 'very_important', 'important', 'normal',
    'not_so_important', 'not_important', 'lowest'
  ) then
    raise exception 'task_priority_invalid' using errcode = '22023';
  end if;
  if p_due_time is not null and p_due_date is null then
    raise exception 'task_due_time_requires_date' using errcode = '22023';
  end if;
  if coalesce(array_length(p_user_ids, 1), 0) > 100
     or coalesce(array_length(p_department_ids, 1), 0) > 50 then
    raise exception 'task_members_too_many' using errcode = '22023';
  end if;

  if p_column_id is null then
    if p_status is null or p_status not in ('todo', 'doing', 'done') then
      raise exception 'task_status_invalid' using errcode = '22023';
    end if;
    select c.id, c.workflow_status
    into v_column_id, v_column_status
    from public.project_columns c
    where c.project_id = p_project_id
      and c.is_default
      and c.workflow_status = p_status;
  else
    select c.id, c.workflow_status
    into v_column_id, v_column_status
    from public.project_columns c
    where c.id = p_column_id
      and c.project_id = p_project_id;
  end if;
  if v_column_id is null then
    raise exception 'project_column_invalid' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_user_ids, '{}'::uuid[])) selected(user_id)
    where not public.project_includes_user(p_project_id, selected.user_id)
  ) then
    raise exception 'task_member_not_in_project' using errcode = '22023';
  end if;
  if exists (
    select 1
    from unnest(coalesce(p_department_ids, '{}'::uuid[]))
      selected(department_id)
    where not exists (
      select 1
      from public.project_members pm
      where pm.project_id = p_project_id
        and pm.department_id = selected.department_id
    )
  ) then
    raise exception 'task_team_not_in_project' using errcode = '22023';
  end if;

  select selected.user_id
  into v_primary_user
  from unnest(coalesce(p_user_ids, '{}'::uuid[]))
    with ordinality selected(user_id, ordering)
  order by selected.ordering
  limit 1;

  insert into public.project_tasks (
    organization_id, project_id, title, description, status, column_id,
    priority, assignee_id, due_date, due_time, created_by
  )
  values (
    v_org, p_project_id, btrim(p_title),
    nullif(btrim(coalesce(p_description, '')), ''),
    v_column_status, v_column_id, p_priority, v_primary_user,
    p_due_date, p_due_time, v_uid
  )
  returning id into v_task_id;

  insert into public.project_task_members (
    organization_id, project_id, task_id, user_id, added_by
  )
  select v_org, p_project_id, v_task_id, selected.user_id, v_uid
  from unnest(coalesce(p_user_ids, '{}'::uuid[])) selected(user_id)
  on conflict do nothing;

  insert into public.project_task_members (
    organization_id, project_id, task_id, department_id, added_by
  )
  select v_org, p_project_id, v_task_id, selected.department_id, v_uid
  from unnest(coalesce(p_department_ids, '{}'::uuid[]))
    selected(department_id)
  on conflict do nothing;

  return v_task_id;
end;
$$;

create or replace function public.update_project_task(
  p_task_id uuid,
  p_title text,
  p_description text,
  p_priority text,
  p_column_id uuid,
  p_due_date date,
  p_due_time time,
  p_user_ids uuid[] default '{}'::uuid[],
  p_department_ids uuid[] default '{}'::uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_project_id uuid;
  v_column_status text;
  v_primary_user uuid;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select t.project_id
  into v_project_id
  from public.project_tasks t
  where t.id = p_task_id
    and t.organization_id = v_org;
  if v_project_id is null or not public.can_view_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_title is null
     or char_length(btrim(p_title)) < 2
     or char_length(p_title) > 200 then
    raise exception 'task_title_invalid' using errcode = '22023';
  end if;
  if p_description is not null and char_length(p_description) > 4000 then
    raise exception 'task_description_too_long' using errcode = '22023';
  end if;
  if p_priority is null or p_priority not in (
    'force', 'very_important', 'important', 'normal',
    'not_so_important', 'not_important', 'lowest'
  ) then
    raise exception 'task_priority_invalid' using errcode = '22023';
  end if;
  if p_due_time is not null and p_due_date is null then
    raise exception 'task_due_time_requires_date' using errcode = '22023';
  end if;
  if coalesce(array_length(p_user_ids, 1), 0) > 100
     or coalesce(array_length(p_department_ids, 1), 0) > 50 then
    raise exception 'task_members_too_many' using errcode = '22023';
  end if;

  select c.workflow_status
  into v_column_status
  from public.project_columns c
  where c.id = p_column_id
    and c.project_id = v_project_id;
  if v_column_status is null then
    raise exception 'project_column_invalid' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_user_ids, '{}'::uuid[])) selected(user_id)
    where not public.project_includes_user(v_project_id, selected.user_id)
  ) then
    raise exception 'task_member_not_in_project' using errcode = '22023';
  end if;
  if exists (
    select 1
    from unnest(coalesce(p_department_ids, '{}'::uuid[]))
      selected(department_id)
    where not exists (
      select 1
      from public.project_members pm
      where pm.project_id = v_project_id
        and pm.department_id = selected.department_id
    )
  ) then
    raise exception 'task_team_not_in_project' using errcode = '22023';
  end if;

  select selected.user_id
  into v_primary_user
  from unnest(coalesce(p_user_ids, '{}'::uuid[]))
    with ordinality selected(user_id, ordering)
  order by selected.ordering
  limit 1;

  update public.project_tasks
  set title = btrim(p_title),
      description = nullif(btrim(coalesce(p_description, '')), ''),
      priority = p_priority,
      column_id = p_column_id,
      status = v_column_status,
      assignee_id = v_primary_user,
      due_date = p_due_date,
      due_time = p_due_time
  where id = p_task_id
    and organization_id = v_org;

  delete from public.project_task_members m
  where m.task_id = p_task_id
    and (
      (
        m.user_id is not null
        and not (m.user_id = any(coalesce(p_user_ids, '{}'::uuid[])))
      )
      or (
        m.department_id is not null
        and not (
          m.department_id = any(coalesce(p_department_ids, '{}'::uuid[]))
        )
      )
    );

  insert into public.project_task_members (
    organization_id, project_id, task_id, user_id, added_by
  )
  select v_org, v_project_id, p_task_id, selected.user_id, v_uid
  from unnest(coalesce(p_user_ids, '{}'::uuid[])) selected(user_id)
  on conflict do nothing;

  insert into public.project_task_members (
    organization_id, project_id, task_id, department_id, added_by
  )
  select v_org, v_project_id, p_task_id, selected.department_id, v_uid
  from unnest(coalesce(p_department_ids, '{}'::uuid[]))
    selected(department_id)
  on conflict do nothing;
end;
$$;

create or replace function public.move_project_task(
  p_task_id uuid,
  p_column_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_project_id uuid;
  v_status text;
begin
  if (select auth.uid()) is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select t.project_id
  into v_project_id
  from public.project_tasks t
  where t.id = p_task_id
    and t.organization_id = v_org;
  if v_project_id is null or not public.can_view_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  select c.workflow_status
  into v_status
  from public.project_columns c
  where c.id = p_column_id
    and c.project_id = v_project_id;
  if v_status is null then
    raise exception 'project_column_invalid' using errcode = '22023';
  end if;

  update public.project_tasks
  set column_id = p_column_id,
      status = v_status
  where id = p_task_id
    and organization_id = v_org;
end;
$$;

create or replace function public.create_project_column(
  p_project_id uuid,
  p_name text,
  p_workflow_status text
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
  v_position integer;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.can_manage_project(p_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 50 then
    raise exception 'project_column_name_invalid' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.project_columns c
    where c.project_id = p_project_id
      and lower(c.name) = lower(btrim(p_name))
  ) then
    raise exception 'project_column_name_taken' using errcode = '23505';
  end if;
  if p_workflow_status is null
     or p_workflow_status not in ('todo', 'doing', 'done') then
    raise exception 'project_column_status_invalid' using errcode = '22023';
  end if;
  if (
    select count(*)
    from public.project_columns c
    where c.project_id = p_project_id
  ) >= 20 then
    raise exception 'project_column_limit' using errcode = '22023';
  end if;

  select coalesce(max(c.position), -1) + 1
  into v_position
  from public.project_columns c
  where c.project_id = p_project_id;

  insert into public.project_columns (
    organization_id, project_id, name, workflow_status,
    position, created_by
  )
  values (
    v_org, p_project_id, btrim(p_name), p_workflow_status,
    v_position, v_uid
  )
  returning id into v_id;

  insert into public.project_task_events (
    organization_id, project_id, actor_id, event_type, payload
  )
  values (
    v_org, p_project_id, v_uid, 'column_created',
    jsonb_build_object('column_id', v_id, 'name', btrim(p_name),
      'workflow_status', p_workflow_status, 'position', v_position)
  );
  return v_id;
end;
$$;

create or replace function public.rename_project_column(
  p_column_id uuid,
  p_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_project_id uuid;
  v_old_name text;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select c.project_id, c.name
  into v_project_id, v_old_name
  from public.project_columns c
  where c.id = p_column_id
    and c.organization_id = v_org;
  if v_project_id is null or not public.can_manage_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 50 then
    raise exception 'project_column_name_invalid' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.project_columns c
    where c.project_id = v_project_id
      and c.id <> p_column_id
      and lower(c.name) = lower(btrim(p_name))
  ) then
    raise exception 'project_column_name_taken' using errcode = '23505';
  end if;

  update public.project_columns
  set name = btrim(p_name)
  where id = p_column_id
    and organization_id = v_org;

  insert into public.project_task_events (
    organization_id, project_id, actor_id, event_type, payload
  )
  values (
    v_org, v_project_id, v_uid, 'column_renamed',
    jsonb_build_object('column_id', p_column_id, 'from', v_old_name,
      'to', btrim(p_name))
  );
end;
$$;

create or replace function public.move_project_column(
  p_column_id uuid,
  p_direction integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_project_id uuid;
  v_position integer;
  v_neighbor_id uuid;
  v_neighbor_position integer;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_direction is null or p_direction not in (-1, 1) then
    raise exception 'project_column_direction_invalid' using errcode = '22023';
  end if;

  select c.project_id, c.position
  into v_project_id, v_position
  from public.project_columns c
  where c.id = p_column_id
    and c.organization_id = v_org;
  if v_project_id is null or not public.can_manage_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_direction < 0 then
    select c.id, c.position
    into v_neighbor_id, v_neighbor_position
    from public.project_columns c
    where c.project_id = v_project_id
      and c.position < v_position
    order by c.position desc
    limit 1;
  else
    select c.id, c.position
    into v_neighbor_id, v_neighbor_position
    from public.project_columns c
    where c.project_id = v_project_id
      and c.position > v_position
    order by c.position
    limit 1;
  end if;

  if v_neighbor_id is null then
    return;
  end if;

  update public.project_columns
  set position = 2147483647
  where id = p_column_id;
  update public.project_columns
  set position = v_position
  where id = v_neighbor_id;
  update public.project_columns
  set position = v_neighbor_position
  where id = p_column_id;

  insert into public.project_task_events (
    organization_id, project_id, actor_id, event_type, payload
  )
  values (
    v_org, v_project_id, v_uid, 'column_reordered',
    jsonb_build_object('column_id', p_column_id,
      'from_position', v_position, 'to_position', v_neighbor_position)
  );
end;
$$;

create or replace function public.delete_project_column(p_column_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_project_id uuid;
  v_status text;
  v_name text;
  v_default_id uuid;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select c.project_id, c.workflow_status, c.name
  into v_project_id, v_status, v_name
  from public.project_columns c
  where c.id = p_column_id
    and c.organization_id = v_org;
  if v_project_id is null or not public.can_manage_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.project_columns c
    where c.id = p_column_id and c.is_default
  ) then
    raise exception 'project_default_column_locked' using errcode = '22023';
  end if;

  select c.id
  into v_default_id
  from public.project_columns c
  where c.project_id = v_project_id
    and c.workflow_status = v_status
    and c.is_default;
  if v_default_id is null then
    raise exception 'project_default_column_missing' using errcode = 'P0002';
  end if;

  update public.project_tasks
  set column_id = v_default_id,
      status = v_status
  where column_id = p_column_id;

  delete from public.project_columns
  where id = p_column_id
    and organization_id = v_org;

  with ordered as (
    select c.id, row_number() over (order by c.position, c.id) - 1 as next_position
    from public.project_columns c
    where c.project_id = v_project_id
  )
  update public.project_columns c
  set position = ordered.next_position
  from ordered
  where c.id = ordered.id;

  insert into public.project_task_events (
    organization_id, project_id, actor_id, event_type, payload
  )
  values (
    v_org, v_project_id, v_uid, 'column_deleted',
    jsonb_build_object('column_id', p_column_id, 'name', v_name,
      'workflow_status', v_status, 'moved_to_column_id', v_default_id)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. timer RPCs
-- ---------------------------------------------------------------------------
create or replace function public.start_project_task_timer(p_task_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_project_id uuid;
  v_status text;
  v_now timestamptz := clock_timestamp();
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select t.project_id, t.status
  into v_project_id, v_status
  from public.project_tasks t
  where t.id = p_task_id
    and t.organization_id = v_org;
  if v_project_id is null or not public.can_view_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_status = 'done' then
    raise exception 'timer_task_completed' using errcode = '22023';
  end if;

  -- Starting a timer switches the user's active task rather than creating
  -- overlapping work sessions.
  update public.project_task_time_entries e
  set stopped_at = v_now,
      elapsed_seconds = greatest(
        0,
        floor(extract(epoch from (v_now - e.started_at)))::bigint
      )
  where e.organization_id = v_org
    and e.user_id = v_uid
    and e.stopped_at is null;

  insert into public.project_task_time_entries (
    organization_id, project_id, task_id, user_id, started_at
  )
  values (v_org, v_project_id, p_task_id, v_uid, v_now);

  return v_now;
end;
$$;

create or replace function public.stop_project_task_timer(p_task_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_entry_id uuid;
  v_started_at timestamptz;
  v_now timestamptz := clock_timestamp();
  v_elapsed bigint;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select e.id, e.started_at
  into v_entry_id, v_started_at
  from public.project_task_time_entries e
  where e.organization_id = v_org
    and e.task_id = p_task_id
    and e.user_id = v_uid
    and e.stopped_at is null
    and e.project_id is not null
    and public.can_view_project(e.project_id)
  order by e.started_at desc
  limit 1
  for update;
  if v_entry_id is null then
    raise exception 'task_timer_not_running' using errcode = 'P0002';
  end if;

  v_elapsed := greatest(
    0,
    floor(extract(epoch from (v_now - v_started_at)))::bigint
  );
  update public.project_task_time_entries
  set stopped_at = v_now,
      elapsed_seconds = v_elapsed
  where id = v_entry_id
    and organization_id = v_org;

  return v_elapsed;
end;
$$;

-- Keep assignment records consistent when a project member/team is removed.
-- The existing project-level removal RPC remains the only membership writer.

-- ---------------------------------------------------------------------------
-- 6. RPC privileges
-- ---------------------------------------------------------------------------
revoke all on function public.create_project_task(
  uuid, text, text, text, uuid, text, date, time, uuid[], uuid[]
) from public;
revoke all on function public.create_project_task(
  uuid, text, text, text, uuid, text, date, time, uuid[], uuid[]
) from anon;
grant execute on function public.create_project_task(
  uuid, text, text, text, uuid, text, date, time, uuid[], uuid[]
) to authenticated;

revoke all on function public.update_project_task(
  uuid, text, text, text, uuid, date, time, uuid[], uuid[]
) from public;
revoke all on function public.update_project_task(
  uuid, text, text, text, uuid, date, time, uuid[], uuid[]
) from anon;
grant execute on function public.update_project_task(
  uuid, text, text, text, uuid, date, time, uuid[], uuid[]
) to authenticated;

revoke all on function public.move_project_task(uuid, uuid) from public;
revoke all on function public.move_project_task(uuid, uuid) from anon;
grant execute on function public.move_project_task(uuid, uuid)
  to authenticated;

revoke all on function public.create_project_column(uuid, text, text)
  from public;
revoke all on function public.create_project_column(uuid, text, text)
  from anon;
grant execute on function public.create_project_column(uuid, text, text)
  to authenticated;

revoke all on function public.rename_project_column(uuid, text) from public;
revoke all on function public.rename_project_column(uuid, text) from anon;
grant execute on function public.rename_project_column(uuid, text)
  to authenticated;

revoke all on function public.move_project_column(uuid, integer) from public;
revoke all on function public.move_project_column(uuid, integer) from anon;
grant execute on function public.move_project_column(uuid, integer)
  to authenticated;

revoke all on function public.delete_project_column(uuid) from public;
revoke all on function public.delete_project_column(uuid) from anon;
grant execute on function public.delete_project_column(uuid)
  to authenticated;

revoke all on function public.start_project_task_timer(uuid) from public;
revoke all on function public.start_project_task_timer(uuid) from anon;
grant execute on function public.start_project_task_timer(uuid)
  to authenticated;

revoke all on function public.stop_project_task_timer(uuid) from public;
revoke all on function public.stop_project_task_timer(uuid) from anon;
grant execute on function public.stop_project_task_timer(uuid)
  to authenticated;
