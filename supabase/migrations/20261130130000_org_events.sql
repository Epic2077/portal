-- Organization events for the /org board: one main event with a live
-- countdown plus a smaller list of upcoming events.
--
-- Managed from /admin/events behind `org.events.manage`. Readable by anyone
-- with `org.board.view` (the board itself).

-- ---------------------------------------------------------------------------
-- 1. capability
-- ---------------------------------------------------------------------------
insert into public.access_capabilities
  (key, group_key, sort_order, scopes, category_module)
values
  ('org.events.manage', 'org', 30, array['none', 'all'], null)
on conflict (key) do update
set group_key = excluded.group_key,
    sort_order = excluded.sort_order,
    scopes = excluded.scopes,
    category_module = excluded.category_module;

insert into public.access_grants
  (subject_type, role, capability, mode, scope)
values
  ('role', 'admin', 'org.events.manage', 'grant', 'all')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. events
-- ---------------------------------------------------------------------------
create table if not exists public.org_events (
  id uuid primary key default gen_random_uuid(),
  title text not null
    check (char_length(btrim(title)) between 2 and 120),
  description text
    check (description is null or char_length(description) <= 4000),
  starts_at timestamptz not null,
  is_main boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.org_events is
  'Organization events: one main event (is_main) plus upcoming ones for /org.';

create index if not exists org_events_starts_at_idx
  on public.org_events (starts_at);

-- At most one main event at a time.
create unique index if not exists org_events_single_main_key
  on public.org_events (is_main)
  where is_main;

drop trigger if exists org_events_touch on public.org_events;
create trigger org_events_touch
before update on public.org_events
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 3. privileges + RLS
-- ---------------------------------------------------------------------------
alter table public.org_events enable row level security;

revoke all on table public.org_events from anon;
grant select, insert, update, delete on table public.org_events
  to authenticated;

drop policy if exists "org_events_select" on public.org_events;
create policy "org_events_select"
on public.org_events
for select
to authenticated
using (public.has_capability('org.board.view'));

drop policy if exists "org_events_insert" on public.org_events;
create policy "org_events_insert"
on public.org_events
for insert
to authenticated
with check (public.has_full_capability('org.events.manage'));

drop policy if exists "org_events_update" on public.org_events;
create policy "org_events_update"
on public.org_events
for update
to authenticated
using (public.has_full_capability('org.events.manage'))
with check (public.has_full_capability('org.events.manage'));

drop policy if exists "org_events_delete" on public.org_events;
create policy "org_events_delete"
on public.org_events
for delete
to authenticated
using (public.has_full_capability('org.events.manage'));

-- ---------------------------------------------------------------------------
-- 4. set the single main event atomically
-- ---------------------------------------------------------------------------
create or replace function public.set_main_org_event(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.has_full_capability('org.events.manage') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  update public.org_events
  set is_main = false
  where is_main
    and id <> p_id;

  update public.org_events
  set is_main = true
  where id = p_id;

  if not found then
    raise exception 'event_not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.set_main_org_event(uuid) from anon;
grant execute on function public.set_main_org_event(uuid) to authenticated;
