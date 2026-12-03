-- Employee request forms: template catalogue, submissions, attachments,
-- signatures and the two-step workflow (team manager -> routed role).
--
-- Tenant tables carry `organization_id`; mutations go through security-definer
-- RPCs so status transitions, snapshots and the timeline stay atomic. Reads are
-- RLS-scoped to the requester, the assigned manager, team approvers and the
-- reviewer role the form was routed to.

-- ---------------------------------------------------------------------------
-- 1. capabilities
-- ---------------------------------------------------------------------------
insert into public.access_capabilities
  (key, group_key, sort_order, scopes, category_module)
values
  ('forms.view', 'forms', 10, array['none', 'all'], null),
  ('forms.approve', 'forms', 20, array['none', 'team', 'all'], null),
  ('forms.review', 'forms', 30, array['none', 'team', 'all'], null),
  ('forms.manage', 'forms', 40, array['none', 'all'], null)
on conflict (key) do update
set group_key = excluded.group_key,
    sort_order = excluded.sort_order,
    scopes = excluded.scopes,
    category_module = excluded.category_module;

-- Default role grants. `create_organization()` copies role-level grants from
-- the template org, so seeding every existing org also covers future tenants.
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
  ('employee', 'forms.view', 'all'),
  ('manager', 'forms.view', 'all'),
  ('manager', 'forms.approve', 'team'),
  ('manager', 'forms.review', 'team'),
  ('ceo', 'forms.view', 'all'),
  ('ceo', 'forms.approve', 'all'),
  ('ceo', 'forms.review', 'all'),
  ('admin', 'forms.view', 'all'),
  ('admin', 'forms.approve', 'all'),
  ('admin', 'forms.review', 'all'),
  ('admin', 'forms.manage', 'all')
) as defaults (role, capability, scope)
on conflict do nothing;

-- Used to compare the viewer's role with the role a form was routed to.
create or replace function public.app_role_rank(p_role text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_role
    when 'owner' then 5
    when 'admin' then 4
    when 'ceo' then 3
    when 'manager' then 2
    when 'employee' then 1
    else 0
  end;
$$;

revoke all on function public.app_role_rank(text) from public;
revoke all on function public.app_role_rank(text) from anon;
grant execute on function public.app_role_rank(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. tables
-- ---------------------------------------------------------------------------
create table if not exists public.form_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  slug text not null
    check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  title text not null
    check (char_length(btrim(title)) between 2 and 120),
  description text
    check (description is null or char_length(description) <= 2000),
  fields jsonb not null default '[]'::jsonb
    check (
      jsonb_typeof(fields) = 'array'
      and jsonb_array_length(fields) between 1 and 30
    ),
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, slug)
);

comment on table public.form_types is
  'Optional custom form templates per organization; built-in templates live in lib/forms/templates.ts.';
comment on column public.form_types.fields is
  'Array of {key,label,type,required?,options?,placeholder?} field definitions.';

create index if not exists form_types_org_sort_idx
  on public.form_types (organization_id, sort_order);

drop trigger if exists form_types_org_guard on public.form_types;
create trigger form_types_org_guard
before insert or update on public.form_types
for each row execute function public.set_row_organization();

drop trigger if exists form_types_touch on public.form_types;
create trigger form_types_touch
before update on public.form_types
for each row execute function public.touch_updated_at();

create table if not exists public.form_submissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  form_slug text not null,
  form_title text not null,
  form_fields jsonb not null default '[]'::jsonb,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  -- Snapshots keep the printed document stable even if profiles, teams or
  -- templates change later.
  requester_name text not null,
  requester_department_id uuid
    references public.departments (id) on delete set null,
  requester_department_name text,
  manager_id uuid references public.profiles (id) on delete set null,
  manager_name text,
  target_role text not null default 'ceo'
    check (target_role in ('manager', 'ceo', 'admin', 'owner')),
  status text not null default 'pending_manager'
    check (status in (
      'pending_manager', 'pending_review', 'approved', 'rejected', 'cancelled'
    )),
  subject text not null
    check (char_length(btrim(subject)) between 2 and 160),
  data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(data) = 'object'),
  requester_signature_name text,
  requester_signature_data text,
  manager_note text
    check (manager_note is null or char_length(manager_note) <= 2000),
  manager_signature_name text,
  manager_signature_data text,
  manager_decided_at timestamptz,
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewer_name text,
  reviewer_note text
    check (reviewer_note is null or char_length(reviewer_note) <= 2000),
  reviewer_signature_name text,
  reviewer_signature_data text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.form_submissions is
  'Request forms with a manager approval step and a final role-routed decision.';
comment on column public.form_submissions.form_fields is
  'Snapshot of the template field definitions used when the form was filled.';
comment on column public.form_submissions.data is
  'Answers keyed by field key, validated server-side against form_fields.';

create index if not exists form_submissions_org_status_idx
  on public.form_submissions (organization_id, status, created_at desc);
create index if not exists form_submissions_org_requester_idx
  on public.form_submissions (organization_id, requester_id, created_at desc);
create index if not exists form_submissions_org_manager_idx
  on public.form_submissions (organization_id, manager_id, status);
create index if not exists form_submissions_org_target_idx
  on public.form_submissions (organization_id, status, target_role);

drop trigger if exists form_submissions_org_guard on public.form_submissions;
create trigger form_submissions_org_guard
before insert or update on public.form_submissions
for each row execute function public.set_row_organization();

drop trigger if exists form_submissions_touch on public.form_submissions;
create trigger form_submissions_touch
before update on public.form_submissions
for each row execute function public.touch_updated_at();

create table if not exists public.form_files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  submission_id uuid not null
    references public.form_submissions (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null
    check (char_length(btrim(file_name)) between 1 and 180),
  mime_type text not null,
  size_bytes bigint not null
    check (size_bytes > 0 and size_bytes <= 5242880),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.form_files is
  'Attachments stored in the private form-attachments bucket; printed inline when they are images.';

create index if not exists form_files_submission_idx
  on public.form_files (submission_id, created_at);

drop trigger if exists form_files_org_guard on public.form_files;
create trigger form_files_org_guard
before insert or update on public.form_files
for each row execute function public.set_row_organization();

create table if not exists public.form_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  submission_id uuid not null
    references public.form_submissions (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text,
  action text not null
    check (action in (
      'submitted',
      'manager_approved',
      'manager_rejected',
      'approved',
      'rejected',
      'cancelled'
    )),
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now()
);

comment on table public.form_events is
  'Append-only workflow timeline shown on the form and in the printout.';

create index if not exists form_events_submission_idx
  on public.form_events (submission_id, created_at);

drop trigger if exists form_events_org_guard on public.form_events;
create trigger form_events_org_guard
before insert or update on public.form_events
for each row execute function public.set_row_organization();

-- ---------------------------------------------------------------------------
-- 3. visibility helper + RLS
-- ---------------------------------------------------------------------------
create or replace function public.can_view_form(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.form_submissions s
    where s.id = p_id
      and s.organization_id = public.current_organization_id()
      and (
        s.requester_id = (select auth.uid())
        or s.manager_id = (select auth.uid())
        or public.has_full_capability('forms.manage')
        or (
          s.status <> 'cancelled'
          and public.has_full_capability('forms.approve')
        )
        or (
          s.status <> 'cancelled'
          and public.can_view_user(s.requester_id, 'forms.approve')
        )
        or (
          s.status in ('pending_review', 'approved', 'rejected')
          and public.has_capability('forms.review')
          and public.can_view_user(s.requester_id, 'forms.review')
          and public.app_role_rank(public.current_app_role())
            >= public.app_role_rank(s.target_role)
        )
      )
  );
$$;

revoke all on function public.can_view_form(uuid) from public;
revoke all on function public.can_view_form(uuid) from anon;
grant execute on function public.can_view_form(uuid) to authenticated;

alter table public.form_types enable row level security;
alter table public.form_submissions enable row level security;
alter table public.form_files enable row level security;
alter table public.form_events enable row level security;

revoke all on table public.form_types from anon;
revoke all on table public.form_submissions from anon;
revoke all on table public.form_files from anon;
revoke all on table public.form_events from anon;

grant select, insert, update, delete on table public.form_types
  to authenticated;
grant select on table public.form_submissions to authenticated;
grant select, delete on table public.form_files to authenticated;
grant select on table public.form_events to authenticated;

drop policy if exists "form_types_select" on public.form_types;
create policy "form_types_select"
on public.form_types
for select
to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    public.has_capability('forms.view')
    or public.has_full_capability('forms.manage')
  )
);

drop policy if exists "form_types_insert" on public.form_types;
create policy "form_types_insert"
on public.form_types
for insert
to authenticated
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('forms.manage')
);

drop policy if exists "form_types_update" on public.form_types;
create policy "form_types_update"
on public.form_types
for update
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('forms.manage')
)
with check (
  organization_id = public.current_organization_id()
  and public.has_full_capability('forms.manage')
);

drop policy if exists "form_types_delete" on public.form_types;
create policy "form_types_delete"
on public.form_types
for delete
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.has_full_capability('forms.manage')
);

drop policy if exists "form_submissions_select" on public.form_submissions;
create policy "form_submissions_select"
on public.form_submissions
for select
to authenticated
using (public.can_view_form(id));

drop policy if exists "form_files_select" on public.form_files;
create policy "form_files_select"
on public.form_files
for select
to authenticated
using (public.can_view_form(submission_id));

drop policy if exists "form_files_delete" on public.form_files;
create policy "form_files_delete"
on public.form_files
for delete
to authenticated
using (
  organization_id = public.current_organization_id()
  and uploaded_by = (select auth.uid())
  and exists (
    select 1
    from public.form_submissions s
    where s.id = form_files.submission_id
      and s.organization_id = public.current_organization_id()
      and s.requester_id = (select auth.uid())
      and s.status in ('pending_manager', 'pending_review')
  )
);

drop policy if exists "form_events_select" on public.form_events;
create policy "form_events_select"
on public.form_events
for select
to authenticated
using (public.can_view_form(submission_id));

-- ---------------------------------------------------------------------------
-- 4. submit
-- ---------------------------------------------------------------------------
create or replace function public.submit_form(
  p_form_slug text,
  p_form_title text,
  p_form_fields jsonb,
  p_subject text,
  p_data jsonb,
  p_target_role text,
  p_requester_signature_name text,
  p_requester_signature_data text,
  p_attachments jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_requester_name text;
  v_department_id uuid;
  v_department_name text;
  v_manager_id uuid;
  v_manager_name text;
  v_status text;
  v_id uuid;
  v_attachment jsonb;
  v_path text;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not public.has_capability('forms.view') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_form_slug is null
     or p_form_slug !~ '^[a-z0-9][a-z0-9-]{1,60}$' then
    raise exception 'form_type_invalid' using errcode = '22023';
  end if;

  if p_form_title is null
     or char_length(btrim(p_form_title)) < 2
     or char_length(p_form_title) > 120 then
    raise exception 'form_title_invalid' using errcode = '22023';
  end if;

  if p_subject is null
     or char_length(btrim(p_subject)) < 2
     or char_length(p_subject) > 160 then
    raise exception 'subject_invalid' using errcode = '22023';
  end if;

  if p_target_role not in ('manager', 'ceo', 'admin', 'owner') then
    raise exception 'target_role_invalid' using errcode = '22023';
  end if;

  if p_form_fields is null
     or jsonb_typeof(p_form_fields) <> 'array'
     or jsonb_array_length(p_form_fields) > 30 then
    raise exception 'form_fields_invalid' using errcode = '22023';
  end if;

  if p_data is null
     or jsonb_typeof(p_data) <> 'object'
     or pg_column_size(p_data) > 65536 then
    raise exception 'form_data_invalid' using errcode = '22023';
  end if;

  if p_requester_signature_name is null
     or char_length(btrim(p_requester_signature_name)) < 2
     or char_length(p_requester_signature_name) > 120
     or p_requester_signature_data is null
     or p_requester_signature_data not like 'data:image/png;base64,%'
     or char_length(p_requester_signature_data) > 400000 then
    raise exception 'signature_required' using errcode = '22023';
  end if;

  if p_attachments is null
     or jsonb_typeof(p_attachments) <> 'array'
     or jsonb_array_length(p_attachments) > 5 then
    raise exception 'attachments_invalid' using errcode = '22023';
  end if;

  select p.full_name
  into v_requester_name
  from public.profiles p
  where p.id = v_uid;

  select m.department_id, d.name, d.manager_id
  into v_department_id, v_department_name, v_manager_id
  from public.organization_members m
  left join public.departments d
    on d.id = m.department_id
   and d.organization_id = v_org
  where m.organization_id = v_org
    and m.user_id = v_uid
    and m.status = 'active';

  -- Requesting your own approval would stall the form; skip straight to the
  -- routed reviewer.
  if v_manager_id = v_uid then
    v_manager_id := null;
  end if;

  if v_manager_id is not null then
    select p.full_name
    into v_manager_name
    from public.profiles p
    where p.id = v_manager_id;
  end if;

  v_status := case
    when v_manager_id is null then 'pending_review'
    else 'pending_manager'
  end;

  insert into public.form_submissions (
    organization_id,
    form_slug,
    form_title,
    form_fields,
    requester_id,
    requester_name,
    requester_department_id,
    requester_department_name,
    manager_id,
    manager_name,
    target_role,
    status,
    subject,
    data,
    requester_signature_name,
    requester_signature_data
  )
  values (
    v_org,
    p_form_slug,
    btrim(p_form_title),
    p_form_fields,
    v_uid,
    coalesce(v_requester_name, 'کارمند'),
    v_department_id,
    v_department_name,
    v_manager_id,
    v_manager_name,
    p_target_role,
    v_status,
    btrim(p_subject),
    p_data,
    btrim(p_requester_signature_name),
    p_requester_signature_data
  )
  returning id into v_id;

  insert into public.form_events (
    organization_id, submission_id, actor_id, actor_name, action
  )
  values (
    v_org, v_id, v_uid, coalesce(v_requester_name, 'کارمند'), 'submitted'
  );

  for v_attachment in select value from jsonb_array_elements(p_attachments)
  loop
    v_path := v_attachment ->> 'path';

    if v_path is null
       or v_path not like v_org::text || '/' || v_uid::text || '/%' then
      raise exception 'attachment_path_invalid' using errcode = '22023';
    end if;

    if v_attachment ->> 'name' is null
       or char_length(btrim(v_attachment ->> 'name')) > 180
       or (v_attachment ->> 'size')::bigint is null
       or (v_attachment ->> 'size')::bigint <= 0
       or (v_attachment ->> 'size')::bigint > 5242880 then
      raise exception 'attachment_invalid' using errcode = '22023';
    end if;

    insert into public.form_files (
      organization_id,
      submission_id,
      storage_path,
      file_name,
      mime_type,
      size_bytes,
      uploaded_by
    )
    values (
      v_org,
      v_id,
      v_path,
      btrim(v_attachment ->> 'name'),
      coalesce(nullif(v_attachment ->> 'mime', ''), 'application/octet-stream'),
      (v_attachment ->> 'size')::bigint,
      v_uid
    );
  end loop;

  return v_id;
end;
$$;

revoke all on function public.submit_form(
  text, text, jsonb, text, jsonb, text, text, text, jsonb
) from public;
revoke all on function public.submit_form(
  text, text, jsonb, text, jsonb, text, text, text, jsonb
) from anon;
grant execute on function public.submit_form(
  text, text, jsonb, text, jsonb, text, text, text, jsonb
) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. manager decision (approve + route, or reject)
-- ---------------------------------------------------------------------------
create or replace function public.decide_form_manager(
  p_id uuid,
  p_decision text,
  p_target_role text,
  p_note text,
  p_signature_name text,
  p_signature_data text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_org uuid := public.current_organization_id();
  v_form public.form_submissions%rowtype;
  v_actor_name text;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select *
  into v_form
  from public.form_submissions s
  where s.id = p_id
    and s.organization_id = v_org
  for update;

  if not found then
    raise exception 'form_not_found' using errcode = 'P0002';
  end if;

  if v_form.status <> 'pending_manager' then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;

  if v_form.requester_id = v_uid then
    raise exception 'self_decision' using errcode = '42501';
  end if;

  if not (
    v_form.manager_id = v_uid
    or public.has_full_capability('forms.approve')
    or public.has_full_capability('forms.manage')
  ) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_decision not in ('approve', 'reject') then
    raise exception 'decision_invalid' using errcode = '22023';
  end if;

  if p_decision = 'approve'
     and p_target_role not in ('manager', 'ceo', 'admin', 'owner') then
    raise exception 'target_role_invalid' using errcode = '22023';
  end if;

  if p_signature_name is null
     or char_length(btrim(p_signature_name)) < 2
     or char_length(p_signature_name) > 120
     or p_signature_data is null
     or p_signature_data not like 'data:image/png;base64,%'
     or char_length(p_signature_data) > 400000 then
    raise exception 'signature_required' using errcode = '22023';
  end if;

  if p_note is not null and char_length(p_note) > 2000 then
    raise exception 'note_too_long' using errcode = '22023';
  end if;

  select p.full_name
  into v_actor_name
  from public.profiles p
  where p.id = v_uid;

  update public.form_submissions
  set status = case
        when p_decision = 'approve' then 'pending_review'
        else 'rejected'
      end,
      target_role = case
        when p_decision = 'approve' then p_target_role
        else target_role
      end,
      manager_note = nullif(btrim(coalesce(p_note, '')), ''),
      manager_signature_name = btrim(p_signature_name),
      manager_signature_data = p_signature_data,
      manager_decided_at = now()
  where id = p_id;

  insert into public.form_events (
    organization_id, submission_id, actor_id, actor_name, action, note
  )
  values (
    v_org,
    p_id,
    v_uid,
    coalesce(v_actor_name, 'مدیر تیم'),
    case
      when p_decision = 'approve' then 'manager_approved'
      else 'manager_rejected'
    end,
    nullif(btrim(coalesce(p_note, '')), '')
  );
end;
$$;

revoke all on function public.decide_form_manager(
  uuid, text, text, text, text, text
) from public;
revoke all on function public.decide_form_manager(
  uuid, text, text, text, text, text
) from anon;
grant execute on function public.decide_form_manager(
  uuid, text, text, text, text, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. routed reviewer decision (final approve / reject)
-- ---------------------------------------------------------------------------
create or replace function public.decide_form(
  p_id uuid,
  p_decision text,
  p_note text,
  p_signature_name text,
  p_signature_data text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_org uuid := public.current_organization_id();
  v_form public.form_submissions%rowtype;
  v_actor_name text;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select *
  into v_form
  from public.form_submissions s
  where s.id = p_id
    and s.organization_id = v_org
  for update;

  if not found then
    raise exception 'form_not_found' using errcode = 'P0002';
  end if;

  if v_form.status <> 'pending_review' then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;

  if v_form.requester_id = v_uid then
    raise exception 'self_decision' using errcode = '42501';
  end if;

  if not (
    public.has_full_capability('forms.manage')
    or (
      public.has_capability('forms.review')
      and public.can_view_user(v_form.requester_id, 'forms.review')
      and public.app_role_rank(public.current_app_role())
        >= public.app_role_rank(v_form.target_role)
    )
  ) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_decision not in ('approve', 'reject') then
    raise exception 'decision_invalid' using errcode = '22023';
  end if;

  if p_signature_name is null
     or char_length(btrim(p_signature_name)) < 2
     or char_length(p_signature_name) > 120
     or p_signature_data is null
     or p_signature_data not like 'data:image/png;base64,%'
     or char_length(p_signature_data) > 400000 then
    raise exception 'signature_required' using errcode = '22023';
  end if;

  if p_note is not null and char_length(p_note) > 2000 then
    raise exception 'note_too_long' using errcode = '22023';
  end if;

  select p.full_name
  into v_actor_name
  from public.profiles p
  where p.id = v_uid;

  update public.form_submissions
  set status = case
        when p_decision = 'approve' then 'approved'
        else 'rejected'
      end,
      reviewer_id = v_uid,
      reviewer_name = coalesce(v_actor_name, 'بررسی‌کننده'),
      reviewer_note = nullif(btrim(coalesce(p_note, '')), ''),
      reviewer_signature_name = btrim(p_signature_name),
      reviewer_signature_data = p_signature_data,
      reviewed_at = now()
  where id = p_id;

  insert into public.form_events (
    organization_id, submission_id, actor_id, actor_name, action, note
  )
  values (
    v_org,
    p_id,
    v_uid,
    coalesce(v_actor_name, 'بررسی‌کننده'),
    case
      when p_decision = 'approve' then 'approved'
      else 'rejected'
    end,
    nullif(btrim(coalesce(p_note, '')), '')
  );
end;
$$;

revoke all on function public.decide_form(
  uuid, text, text, text, text
) from public;
revoke all on function public.decide_form(
  uuid, text, text, text, text
) from anon;
grant execute on function public.decide_form(
  uuid, text, text, text, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. requester cancellation
-- ---------------------------------------------------------------------------
create or replace function public.cancel_form(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_org uuid := public.current_organization_id();
  v_form public.form_submissions%rowtype;
  v_actor_name text;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select *
  into v_form
  from public.form_submissions s
  where s.id = p_id
    and s.organization_id = v_org
  for update;

  if not found then
    raise exception 'form_not_found' using errcode = 'P0002';
  end if;

  if v_form.requester_id <> v_uid then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if v_form.status not in ('pending_manager', 'pending_review') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;

  select p.full_name
  into v_actor_name
  from public.profiles p
  where p.id = v_uid;

  update public.form_submissions
  set status = 'cancelled'
  where id = p_id;

  insert into public.form_events (
    organization_id, submission_id, actor_id, actor_name, action
  )
  values (
    v_org, p_id, v_uid, coalesce(v_actor_name, 'درخواست‌دهنده'), 'cancelled'
  );
end;
$$;

revoke all on function public.cancel_form(uuid) from public;
revoke all on function public.cancel_form(uuid) from anon;
grant execute on function public.cancel_form(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. private attachment bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'form-attachments',
  'form-attachments',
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

-- No storage.objects policies: uploads use short-lived signed URLs and reads
-- use server-generated signed URLs (see lib/forms/actions.ts and loaders).

-- Verification:
--   select key, scopes from public.access_capabilities where group_key = 'forms';
--   select id, public, file_size_limit from storage.buckets where id = 'form-attachments';
--   -- submit from /forms/new, then:
--   select subject, status, target_role, manager_name from public.form_submissions;
--   select action, actor_name from public.form_events order by created_at;
