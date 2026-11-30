-- Organization board: the default «سازمان» page. A pinned notice board plus
-- the overview numbers rendered on /org.
--
-- Still single-tenant: when the multi-organization phase lands
-- (dashboard_plans.md §2) this table gains organization_id and the policies
-- gain the tenant check like every other content table.

-- ---------------------------------------------------------------------------
-- 1. capabilities
-- ---------------------------------------------------------------------------
insert into public.access_capabilities
  (key, group_key, sort_order, scopes, category_module)
values
  ('org.board.view', 'org', 10, array['none', 'all'], null),
  ('org.board.manage', 'org', 20, array['none', 'all'], null)
on conflict (key) do update
set group_key = excluded.group_key,
    sort_order = excluded.sort_order,
    scopes = excluded.scopes,
    category_module = excluded.category_module;

-- Everyone can read and post; admins can pin and moderate. Owner is implicit.
insert into public.access_grants
  (subject_type, role, capability, mode, scope)
values
  ('role', 'employee', 'org.board.view', 'grant', 'all'),
  ('role', 'manager', 'org.board.view', 'grant', 'all'),
  ('role', 'ceo', 'org.board.view', 'grant', 'all'),
  ('role', 'admin', 'org.board.view', 'grant', 'all'),
  ('role', 'admin', 'org.board.manage', 'grant', 'all')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. board posts
-- ---------------------------------------------------------------------------
create table if not exists public.org_board_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null
    check (char_length(btrim(title)) between 2 and 120),
  body text not null
    check (char_length(btrim(body)) between 2 and 4000),
  is_pinned boolean not null default false,
  pinned_at timestamptz,
  pinned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.org_board_posts is
  'Organization notice board: short pinned messages shown on /org.';

create index if not exists org_board_posts_pinned_idx
  on public.org_board_posts (is_pinned desc, created_at desc);
create index if not exists org_board_posts_created_idx
  on public.org_board_posts (created_at desc);

drop trigger if exists org_board_posts_touch on public.org_board_posts;
create trigger org_board_posts_touch
before update on public.org_board_posts
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 3. privileges + RLS
-- ---------------------------------------------------------------------------
alter table public.org_board_posts enable row level security;

revoke all on table public.org_board_posts from anon;
grant select, insert, update, delete on table public.org_board_posts
  to authenticated;

drop policy if exists "org_board_posts_select" on public.org_board_posts;
create policy "org_board_posts_select"
on public.org_board_posts
for select
to authenticated
using (public.has_capability('org.board.view'));

drop policy if exists "org_board_posts_insert" on public.org_board_posts;
create policy "org_board_posts_insert"
on public.org_board_posts
for insert
to authenticated
with check (
  public.has_capability('org.board.view')
  and author_id = (select auth.uid())
  and not is_pinned
  and pinned_at is null
  and pinned_by is null
);

-- Authors may edit their own unpinned posts; admins may edit any post
-- (including pinning and unpinning).
drop policy if exists "org_board_posts_update" on public.org_board_posts;
create policy "org_board_posts_update"
on public.org_board_posts
for update
to authenticated
using (
  public.has_full_capability('org.board.manage')
  or (
    public.has_capability('org.board.view')
    and author_id = (select auth.uid())
    and not is_pinned
  )
)
with check (
  public.has_full_capability('org.board.manage')
  or (
    public.has_capability('org.board.view')
    and author_id = (select auth.uid())
    and not is_pinned
  )
);

drop policy if exists "org_board_posts_delete" on public.org_board_posts;
create policy "org_board_posts_delete"
on public.org_board_posts
for delete
to authenticated
using (
  public.has_full_capability('org.board.manage')
  or (
    public.has_capability('org.board.view')
    and author_id = (select auth.uid())
    and not is_pinned
  )
);
