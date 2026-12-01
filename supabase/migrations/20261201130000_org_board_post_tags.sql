-- Board messages: a dedicated "who may write" capability and an optional tag.
-- Everyone with org.board.view can read; org.board.post (manager, ceo, admin
-- by default) may create; org.board.manage still owns pinning/moderation.

-- ---------------------------------------------------------------------------
-- 1. capability
-- ---------------------------------------------------------------------------
insert into public.access_capabilities
  (key, group_key, sort_order, scopes, category_module)
values
  ('org.board.post', 'org', 15, array['none', 'all'], null)
on conflict (key) do update
set group_key = excluded.group_key,
    sort_order = excluded.sort_order,
    scopes = excluded.scopes,
    category_module = excluded.category_module;

-- Writing is for management by default; the owner console can widen or narrow
-- it per role, team or person.
insert into public.access_grants
  (subject_type, role, capability, mode, scope)
values
  ('role', 'manager', 'org.board.post', 'grant', 'all'),
  ('role', 'ceo', 'org.board.post', 'grant', 'all'),
  ('role', 'admin', 'org.board.post', 'grant', 'all')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. tag column
-- ---------------------------------------------------------------------------
alter table public.org_board_posts
  add column if not exists tag text;

alter table public.org_board_posts
  drop constraint if exists org_board_posts_tag_check;
alter table public.org_board_posts
  add constraint org_board_posts_tag_check
  check (
    tag is null
    or tag in ('urgent', 'new', 'manager', 'ceo', 'admin', 'owner', 'employee')
  );

-- ---------------------------------------------------------------------------
-- 3. policies: authors need org.board.post
-- ---------------------------------------------------------------------------
drop policy if exists "org_board_posts_insert" on public.org_board_posts;
create policy "org_board_posts_insert"
on public.org_board_posts
for insert
to authenticated
with check (
  public.has_capability('org.board.post')
  and author_id = (select auth.uid())
  and not is_pinned
  and pinned_at is null
  and pinned_by is null
);

drop policy if exists "org_board_posts_update" on public.org_board_posts;
create policy "org_board_posts_update"
on public.org_board_posts
for update
to authenticated
using (
  public.has_full_capability('org.board.manage')
  or (
    public.has_capability('org.board.post')
    and author_id = (select auth.uid())
    and not is_pinned
  )
)
with check (
  public.has_full_capability('org.board.manage')
  or (
    public.has_capability('org.board.post')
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
    public.has_capability('org.board.post')
    and author_id = (select auth.uid())
    and not is_pinned
  )
);
