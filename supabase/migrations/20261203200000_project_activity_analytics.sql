-- Detailed activity reports and efficient task-card comment previews.

create index if not exists project_task_events_actor_time_idx
  on public.project_task_events (organization_id, actor_id, occurred_at desc);

create table if not exists public.project_activity_read_defaults (
  organization_id uuid primary key
    references public.organizations(id) on delete cascade,
  baseline_at timestamptz not null default clock_timestamp()
);

alter table public.project_activity_read_defaults enable row level security;

drop policy if exists project_activity_read_defaults_select
  on public.project_activity_read_defaults;
create policy project_activity_read_defaults_select
  on public.project_activity_read_defaults
  for select to authenticated
  using (organization_id = public.current_organization_id());

revoke all on public.project_activity_read_defaults
  from public, anon, authenticated;
grant select on public.project_activity_read_defaults to authenticated;

insert into public.project_activity_read_defaults (organization_id)
select o.id
from public.organizations o
on conflict (organization_id) do nothing;

create or replace function public.project_activity_read_defaults_capture()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.project_activity_read_defaults (organization_id)
  values (new.id)
  on conflict (organization_id) do nothing;
  return new;
end;
$$;

drop trigger if exists project_activity_read_defaults_capture
  on public.organizations;
create trigger project_activity_read_defaults_capture
after insert on public.organizations
for each row execute function public.project_activity_read_defaults_capture();

create table if not exists public.project_task_activity_reads (
  organization_id uuid not null
    references public.organizations(id) on delete cascade,
  task_id uuid not null
    references public.project_tasks(id) on delete cascade,
  user_id uuid not null
    references auth.users(id) on delete cascade,
  last_read_at timestamptz not null default clock_timestamp(),
  primary key (organization_id, task_id, user_id)
);

alter table public.project_task_activity_reads enable row level security;

drop policy if exists project_task_activity_reads_select
  on public.project_task_activity_reads;
create policy project_task_activity_reads_select
  on public.project_task_activity_reads
  for select to authenticated
  using (
    project_task_activity_reads.organization_id =
      public.current_organization_id()
    and project_task_activity_reads.user_id = (select auth.uid())
    and exists (
      select 1
      from public.project_tasks t
      where t.id = project_task_activity_reads.task_id
        and t.organization_id =
          project_task_activity_reads.organization_id
        and public.can_view_project(t.project_id)
    )
  );

revoke all on public.project_task_activity_reads from public, anon, authenticated;
grant select on public.project_task_activity_reads to authenticated;

create or replace function public.mark_project_task_activity_read(
  p_task_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_project_id uuid;
  v_user_id uuid;
begin
  v_org := public.current_organization_id();
  v_user_id := (select auth.uid());
  if v_org is null or v_user_id is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  select t.project_id
  into v_project_id
  from public.project_tasks t
  where t.id = p_task_id
    and t.organization_id = v_org;

  if
    v_project_id is null
    or public.can_view_project(v_project_id) is not true
  then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  insert into public.project_task_activity_reads (
    organization_id, task_id, user_id, last_read_at
  )
  values (v_org, p_task_id, v_user_id, clock_timestamp())
  on conflict (organization_id, task_id, user_id)
  do update set last_read_at = excluded.last_read_at;
end;
$$;

revoke all on function public.mark_project_task_activity_read(uuid)
  from public, anon;
grant execute on function public.mark_project_task_activity_read(uuid)
  to authenticated;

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
      'description', new.description,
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
      'description', old.description,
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

create or replace function public.projects_capture_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_type text;
  v_before jsonb;
  v_after jsonb;
begin
  v_after := jsonb_build_object(
    'name', new.name,
    'description', new.description,
    'color', new.color,
    'icon', new.icon,
    'status', new.status,
    'archived_at', new.archived_at
  );

  if tg_op = 'INSERT' then
    v_event_type := 'project_created';
  else
    v_before := jsonb_build_object(
      'name', old.name,
      'description', old.description,
      'color', old.color,
      'icon', old.icon,
      'status', old.status,
      'archived_at', old.archived_at
    );
    if v_before = v_after then
      return new;
    end if;
    v_event_type := 'project_updated';
  end if;

  insert into public.project_task_events (
    organization_id, project_id, actor_id, event_type, payload
  )
  values (
    new.organization_id,
    new.id,
    coalesce((select auth.uid()), new.created_by),
    v_event_type,
    jsonb_build_object('before', v_before, 'after', v_after)
  );

  return new;
end;
$$;

drop trigger if exists projects_capture_activity on public.projects;
create trigger projects_capture_activity
after insert or update on public.projects
for each row execute function public.projects_capture_activity();

create or replace function public.get_project_task_card_activity(
  p_task_ids uuid[]
)
returns table (
  task_id uuid,
  comment_count bigint,
  comment_id uuid,
  author_id uuid,
  body text,
  created_at timestamptz,
  has_unread_activity boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with visible_tasks as (
    select distinct t.id, t.organization_id
    from public.project_tasks t
    where t.id = any(coalesce(p_task_ids, '{}'::uuid[]))
      and t.organization_id = public.current_organization_id()
      and public.can_view_project(t.project_id)
  ),
  ranked_comments as (
    select
      c.task_id,
      c.id as comment_id,
      c.author_id,
      c.body,
      c.created_at,
      count(*) over (partition by c.task_id) as comment_count,
      row_number() over (
        partition by c.task_id
        order by c.created_at desc, c.id desc
      ) as row_number
    from public.project_task_comments c
    join visible_tasks t on t.id = c.task_id
  ),
  unread_tasks as (
    select distinct e.task_id
    from public.project_task_events e
    join visible_tasks t
      on t.id = e.task_id
      and t.organization_id = e.organization_id
    left join public.project_task_activity_reads r
      on r.organization_id = e.organization_id
      and r.task_id = e.task_id
      and r.user_id = (select auth.uid())
    left join public.project_activity_read_defaults d
      on d.organization_id = e.organization_id
    where e.event_type in (
      'task_created',
      'task_updated',
      'task_moved',
      'priority_changed',
      'assignee_changed',
      'deadline_changed',
      'assignee_added',
      'assignee_removed',
      'comment_added',
      'attachment_added',
      'attachment_removed',
      'timer_started',
      'timer_stopped'
    )
      and e.actor_id is distinct from (select auth.uid())
      and e.occurred_at > coalesce(
        r.last_read_at,
        d.baseline_at,
        statement_timestamp()
      )
  )
  select
    t.id,
    coalesce(max(c.comment_count), 0)::bigint,
    c.comment_id,
    c.author_id,
    c.body,
    c.created_at,
    (u.task_id is not null)
  from visible_tasks t
  left join ranked_comments c
    on c.task_id = t.id
    and c.row_number <= 3
  left join unread_tasks u on u.task_id = t.id
  group by t.id, c.comment_id, c.author_id, c.body, c.created_at, u.task_id
  order by t.id, c.created_at desc nulls last;
$$;

comment on function public.get_project_task_card_activity(uuid[]) is
  'Returns comment previews and unread activity flags for accessible tasks.';

revoke all on function public.get_project_task_card_activity(uuid[])
  from public, anon;
grant execute on function public.get_project_task_card_activity(uuid[])
  to authenticated;
