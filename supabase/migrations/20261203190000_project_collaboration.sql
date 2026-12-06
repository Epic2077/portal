-- Project task comments, mentions, private attachments, and activity events.

create table if not exists public.project_task_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid not null
    references public.projects (id) on delete cascade,
  task_id uuid not null
    references public.project_tasks (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null
    check (char_length(btrim(body)) between 1 and 4000),
  mentioned_user_ids uuid[] not null default '{}'::uuid[],
  created_at timestamptz not null default clock_timestamp()
);

comment on table public.project_task_comments is
  'Append-only comments and validated project-member mentions for project tasks.';

create index if not exists project_task_comments_task_time_idx
  on public.project_task_comments (organization_id, task_id, created_at desc);

create table if not exists public.project_task_comment_mentions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid not null
    references public.projects (id) on delete cascade,
  task_id uuid not null
    references public.project_tasks (id) on delete cascade,
  comment_id uuid not null
    references public.project_task_comments (id) on delete cascade,
  mentioned_user_id uuid not null
    references public.profiles (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  constraint project_task_comment_mentions_once
    unique (comment_id, mentioned_user_id)
);

comment on table public.project_task_comment_mentions is
  'In-app notifications created when a project member is mentioned in a task comment.';

create index if not exists project_task_comment_mentions_inbox_idx
  on public.project_task_comment_mentions (
    organization_id, mentioned_user_id, read_at, created_at desc
  );

create table if not exists public.project_task_attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  project_id uuid not null
    references public.projects (id) on delete cascade,
  task_id uuid not null
    references public.project_tasks (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null
    check (char_length(btrim(file_name)) between 1 and 180),
  mime_type text not null,
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  constraint project_task_attachments_mime_type_check check (
    mime_type in (
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'application/zip'
    )
  )
);

comment on table public.project_task_attachments is
  'Private project task files; storage paths are only exposed through short-lived signed URLs.';

create index if not exists project_task_attachments_task_time_idx
  on public.project_task_attachments (organization_id, task_id, created_at desc);

drop trigger if exists project_task_comments_org_guard
  on public.project_task_comments;
create trigger project_task_comments_org_guard
before insert or update on public.project_task_comments
for each row execute function public.set_row_organization();

drop trigger if exists project_task_comment_mentions_org_guard
  on public.project_task_comment_mentions;
create trigger project_task_comment_mentions_org_guard
before insert or update on public.project_task_comment_mentions
for each row execute function public.set_row_organization();

drop trigger if exists project_task_attachments_org_guard
  on public.project_task_attachments;
create trigger project_task_attachments_org_guard
before insert or update on public.project_task_attachments
for each row execute function public.set_row_organization();

alter table public.project_task_comments enable row level security;
alter table public.project_task_comment_mentions enable row level security;
alter table public.project_task_attachments enable row level security;

revoke all on table public.project_task_comments from public, anon, authenticated;
revoke all on table public.project_task_comment_mentions
  from public, anon, authenticated;
revoke all on table public.project_task_attachments
  from public, anon, authenticated;

grant select on table public.project_task_comments to authenticated;
grant select on table public.project_task_comment_mentions to authenticated;
grant select on table public.project_task_attachments to authenticated;

drop policy if exists "project_task_comments_select"
  on public.project_task_comments;
create policy "project_task_comments_select"
on public.project_task_comments
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
);

drop policy if exists "project_task_comment_mentions_select"
  on public.project_task_comment_mentions;
create policy "project_task_comment_mentions_select"
on public.project_task_comment_mentions
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and mentioned_user_id = (select auth.uid())
  and public.can_view_project(project_id)
);

drop policy if exists "project_task_attachments_select"
  on public.project_task_attachments;
create policy "project_task_attachments_select"
on public.project_task_attachments
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.can_view_project(project_id)
);

create or replace function public.project_task_comments_capture_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.project_task_events (
    organization_id, project_id, task_id, actor_id, event_type, payload
  )
  values (
    new.organization_id,
    new.project_id,
    new.task_id,
    coalesce((select auth.uid()), new.author_id),
    'comment_added',
    jsonb_build_object(
      'comment_id', new.id,
      'mention_count', cardinality(new.mentioned_user_ids)
    )
  );

  return new;
end;
$$;

drop trigger if exists project_task_comments_capture_event
  on public.project_task_comments;
create trigger project_task_comments_capture_event
after insert on public.project_task_comments
for each row execute function public.project_task_comments_capture_event();

create or replace function public.project_task_attachments_capture_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.project_task_attachments;
  v_event_type text;
begin
  if tg_op = 'DELETE' then
    v_row := old;
    v_event_type := 'attachment_removed';
  else
    v_row := new;
    v_event_type := 'attachment_added';
  end if;

  insert into public.project_task_events (
    organization_id, project_id, task_id, actor_id, event_type, payload
  )
  values (
    v_row.organization_id,
    v_row.project_id,
    v_row.task_id,
    coalesce((select auth.uid()), v_row.uploaded_by),
    v_event_type,
    jsonb_build_object(
      'attachment_id', v_row.id,
      'file_name', v_row.file_name
    )
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists project_task_attachments_capture_event
  on public.project_task_attachments;
create trigger project_task_attachments_capture_event
after insert or delete on public.project_task_attachments
for each row execute function public.project_task_attachments_capture_event();

create or replace function public.create_project_task_comment(
  p_task_id uuid,
  p_body text,
  p_mentioned_user_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_project_id uuid;
  v_comment_id uuid;
  v_mentions uuid[] := '{}'::uuid[];
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if p_body is null or char_length(btrim(p_body)) not between 1 and 4000 then
    raise exception 'comment_body_invalid' using errcode = '22023';
  end if;
  if cardinality(coalesce(p_mentioned_user_ids, '{}'::uuid[])) > 20 then
    raise exception 'comment_mentions_too_many' using errcode = '22023';
  end if;

  select t.project_id
  into v_project_id
  from public.project_tasks t
  where t.id = p_task_id
    and t.organization_id = v_org;

  if not found or not public.can_view_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  select coalesce(
    array_agg(distinct selected.user_id),
    '{}'::uuid[]
  )
  into v_mentions
  from unnest(coalesce(p_mentioned_user_ids, '{}'::uuid[]))
    as selected(user_id)
  where selected.user_id is not null
    and selected.user_id <> v_uid;

  if cardinality(v_mentions) > 20 then
    raise exception 'comment_mentions_too_many' using errcode = '22023';
  end if;
  if exists (
    select 1
    from unnest(v_mentions) as mentioned(user_id)
    where not public.project_includes_user(v_project_id, mentioned.user_id)
  ) then
    raise exception 'comment_mention_not_allowed' using errcode = '42501';
  end if;

  insert into public.project_task_comments (
    organization_id, project_id, task_id, author_id, body,
    mentioned_user_ids
  )
  values (
    v_org, v_project_id, p_task_id, v_uid, btrim(p_body), v_mentions
  )
  returning id into v_comment_id;

  insert into public.project_task_comment_mentions (
    organization_id, project_id, task_id, comment_id,
    mentioned_user_id, author_id
  )
  select
    v_org, v_project_id, p_task_id, v_comment_id, mentioned.user_id, v_uid
  from unnest(v_mentions) as mentioned(user_id)
  on conflict (comment_id, mentioned_user_id) do nothing;

  return v_comment_id;
end;
$$;

create or replace function public.add_project_task_attachment(
  p_task_id uuid,
  p_storage_path text,
  p_file_name text,
  p_mime_type text,
  p_size_bytes integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_project_id uuid;
  v_attachment_id uuid;
  v_prefix text;
  v_file_key text;
  v_extension text;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_file_name is null
     or char_length(btrim(p_file_name)) not between 1 and 180 then
    raise exception 'attachment_name_invalid' using errcode = '22023';
  end if;
  if p_size_bytes is null or p_size_bytes not between 1 and 5242880 then
    raise exception 'attachment_size_invalid' using errcode = '22023';
  end if;

  v_extension := case p_mime_type
    when 'image/png' then 'png'
    when 'image/jpeg' then 'jpg'
    when 'image/webp' then 'webp'
    when 'image/gif' then 'gif'
    when 'application/pdf' then 'pdf'
    when 'application/msword' then 'doc'
    when 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      then 'docx'
    when 'application/vnd.ms-excel' then 'xls'
    when 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      then 'xlsx'
    when 'text/plain' then 'txt'
    when 'application/zip' then 'zip'
    else null
  end;
  if v_extension is null then
    raise exception 'attachment_type_invalid' using errcode = '22023';
  end if;

  select t.project_id
  into v_project_id
  from public.project_tasks t
  where t.id = p_task_id
    and t.organization_id = v_org
  for update;

  if not found or not public.can_view_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  v_prefix := v_org::text || '/' || p_task_id::text || '/' ||
    v_uid::text || '/';
  if p_storage_path is null
     or left(p_storage_path, char_length(v_prefix)) <> v_prefix then
    raise exception 'attachment_path_invalid' using errcode = '22023';
  end if;

  v_file_key := substr(p_storage_path, char_length(v_prefix) + 1);
  if v_file_key !~
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](png|jpg|webp|gif|pdf|doc|docx|xls|xlsx|txt|zip)$'
     or right(v_file_key, char_length(v_extension) + 1)
       <> '.' || v_extension then
    raise exception 'attachment_path_invalid' using errcode = '22023';
  end if;

  if (
    select count(*)
    from public.project_task_attachments a
    where a.organization_id = v_org
      and a.task_id = p_task_id
  ) >= 20 then
    raise exception 'task_attachments_too_many' using errcode = '22023';
  end if;

  insert into public.project_task_attachments (
    organization_id, project_id, task_id, storage_path, file_name,
    mime_type, size_bytes, uploaded_by
  )
  values (
    v_org, v_project_id, p_task_id, p_storage_path, btrim(p_file_name),
    p_mime_type, p_size_bytes, v_uid
  )
  returning id into v_attachment_id;

  return v_attachment_id;
end;
$$;

create or replace function public.delete_project_task_attachment(
  p_attachment_id uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_project_id uuid;
  v_uploaded_by uuid;
  v_storage_path text;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select a.project_id, a.uploaded_by, a.storage_path
  into v_project_id, v_uploaded_by, v_storage_path
  from public.project_task_attachments a
  where a.id = p_attachment_id
    and a.organization_id = v_org
  for update;

  if not found or not public.can_view_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_uploaded_by is distinct from v_uid
     and not public.can_manage_project(v_project_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  delete from public.project_task_attachments
  where id = p_attachment_id
    and organization_id = v_org;

  return v_storage_path;
end;
$$;

create or replace function public.mark_project_task_comment_mentions_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_updated integer;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  update public.project_task_comment_mentions m
  set read_at = clock_timestamp()
  where m.organization_id = v_org
    and m.mentioned_user_id = v_uid
    and m.read_at is null
    and public.can_view_project(m.project_id);

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

revoke all on function public.create_project_task_comment(uuid, text, uuid[])
  from public, anon;
revoke all on function public.add_project_task_attachment(
  uuid, text, text, text, integer
) from public, anon;
revoke all on function public.delete_project_task_attachment(uuid)
  from public, anon;
revoke all on function public.mark_project_task_comment_mentions_read()
  from public, anon;

grant execute on function public.create_project_task_comment(uuid, text, uuid[])
  to authenticated;
grant execute on function public.add_project_task_attachment(
  uuid, text, text, text, integer
) to authenticated;
grant execute on function public.delete_project_task_attachment(uuid)
  to authenticated;
grant execute on function public.mark_project_task_comment_mentions_read()
  to authenticated;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'project-task-attachments',
  'project-task-attachments',
  false,
  5242880,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'application/zip'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
