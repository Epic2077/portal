# Supabase setup

Everything needed to stand up the database lives in this folder: ordered
migrations for the application schema, booking rules, RLS, reference data and
feature modules, plus an employee provisioning script.

## 1. Environment

Copy `.env.example` to `.env.local` and fill in:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` on self-hosted)
- `SUPABASE_SERVICE_ROLE_KEY` — **server only**, used for provisioning and username login
- `EMPLOYEE_EMAIL_DOMAIN` — defaults to `staff.local`
- `XUI_BASE_URL` / `XUI_USERNAME` / `XUI_PASSWORD` — 3x-ui panel URL (e.g.
  `https://panel.example.com:2053`) and panel login, used only server-side to
  create/remove V2Ray clients. Without them the «کانفیگ» tab shows a setup notice.
- `XUI_SUB_BASE_URL` — optional absolute override for subscription links. When
  unset, the sub address is auto-detected from the panel's settings
  (subDomain/subPort/subPath, e.g. `https://sub.example.com:2096/abcd1234`);
  the final link is `<sub-base>/<subId>` (no `/sub/` segment).

## 2. Apply the migrations

A hosted project:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

Local stack (requires Docker):

```bash
npx supabase start
npx supabase db reset
```

No CLI/network? Run the files in `supabase/migrations/` **in filename
order** in the dashboard SQL editor.

Order matters:

1. `*_init_lunch_schema.sql` — tables and the username normalizer
2. `*_lunch_functions_triggers.sql` — booking rules and auth trigger
3. `*_lunch_rls_policies.sql` — grants and row level security
4. `*_seed_reference_data.sql` — price, window and the weekly menu
5. `*_roles_and_admin.sql` — manager/admin/owner roles and reporting policies
6. `*_coffee_service.sql` — the original coffee settings/orders (superseded by
   step 8 but still needed by the services backfill)
7. `*_teams_and_permissions.sql` — teams (departments), `ceo` role,
   owner-editable role × capability matrix and scoped RLS
8. `*_services_catalog.sql` — `services` + `service_orders`, migrates the old
   coffee table and drops it
9. `*_lunch_day_management.sql` — `lunch.manage`: the day list and reserving
   food on behalf of an employee
10. `*_digital_configs.sql` — V2Ray configs, quotas and panel settings
    (`digital.manage`)
11. `*_lunch_guests.sql` — `lunch_guests` (meals without an account) and the
    manager-only guest policy
12. `*_lunch_staff_same_day.sql` — same-day bookings for `lunch.manage`
    (`can_manage_reservation_day`)
13. `*_layered_access_and_categories.sql` — replaces `role_permissions` with
    `access_grants` (roles, teams, team managers, people), adds the shared
    `access_categories` registry and wires category-aware services + lunch
14. `*_access_deny_precedence.sql` — final resolver functions: grants widen,
    team/manager denies narrow, person exceptions stay final
15. `*_org_board.sql` — `org.board.view` / `org.board.manage` and the
    `org_board_posts` notice board behind `/org` (pinned messages + overview)
16. `*_org_events.sql` — `org.events.manage`, `org_events` (one main event +
    upcoming ones) and the `set_main_org_event(uuid)` RPC
17. `*_lunch_same_day_cutoff.sql` — `before_lunch_cutoff()` closes same-day
    reservations at 11:00 Tehran for everyone, including `lunch.manage`
18. `*_lunch_daily_scoped_reservations.sql` — `/admin/daily` reservations use
    `reports.lunch` (scoped inserts/deletes via `can_view_user`); guests stay
    `lunch.manage`
19. `*_org_board_post_tags.sql` — `org.board.post` gates writing on `/org`,
    `org_board_posts.tag` powers the message tags (urgent/new/roles)
20. `*_organizations_foundation.sql` — organizations, memberships and invite
    links; «کوروش پارس» backfill; `current_organization_id()` and org roles;
    `org.manage` / `org.members.invite` / `org.members.manage` (and the
    platform-level `org.create` catalogue row)
21. `*_organizations_tenant_scoping.sql` — `organization_id` on every tenant
    table, per-org keys/indexes and the `set_row_organization()` guard; org-aware
    resolvers (`effective_scope`, `can_view_user`, `can_reserve`, …) and the full
    RLS rewrite; `my_organization_by_slug()`
22. `*_organization_creation.sql` — the `organizations.plan` column, the
    `create_organization()` RPC (owner membership + seeded settings/categories/
    role matrix), the one-free-org-per-user quota (`can_create_organization`)
    and the removal of the `org.create` capability
23. `*_organization_default_org.sql` — `organizations.is_default` (unique,
    locked for end users), a membership backstop for profiles created after the
    foundation backfill, `create_organization()` without cross-org category
    grants, and `my_organizations()` flagged/sorted by the default tenant
24. `*_organization_invites_flow.sql` — `create_organization_invite`,
    `preview_organization_invite`, `accept_organization_invite` and
    `revoke_organization_invite`; only the md5 digest of a token is stored,
    so the raw link is shown once and cannot be recovered from the database
25. `*_fix_current_organization_id.sql` — the header-less fallback used
    `min(uuid)` (no such Postgres aggregate), which made `/` and `/orgs` fail;
    it now counts the memberships and then reads the single row
26. `*_organization_branding.sql` — `my_organizations()` also returns
    `logo_url` (read from `organizations.settings`) so the switcher and the
    picker can render each org's logo
27. `*_organization_logo_bucket.sql` — public `org-assets` storage bucket
    (images only, 512 KB cap) for uploaded org logos
28. `*_forms_workflow.sql` — `forms.view` / `forms.approve` / `forms.review` /
    `forms.manage`, the `form_types`, `form_submissions`, `form_files` and
    `form_events` tables, the submit/decide/cancel RPCs and the private
    `form-attachments` bucket (signed uploads, 5 MB per file)
29. `*_projects_core.sql` — `projects.view` / `projects.manage`, the `projects`,
    `project_members` (individual or whole team) and `project_tasks` tables,
    `can_view_project` / `can_manage_project` helpers, project/member RPCs and
    the simple todo RLS used by `/[org]/projects` and `/[org]/tasks`
30. `*_project_workflow_analytics.sql` — seven priorities; per-project
    workflow columns; multi-person/team task assignments; optional due times;
    timer sessions; append-only task/project event history; RLS and RPCs for
    task, column and timer mutations
31. `*_project_timer_summary.sql` — indexed, organization- and project-scoped
    aggregate of all contributors' recorded and active timer seconds
32. `*_project_collaboration.sql` — task comments, validated project-member
    mentions and unread notifications, private task attachments with signed
    uploads/downloads, activity event triggers, and collaboration RPCs
33. `*_project_activity_analytics.sql` — project/task description snapshots,
    indexed activity queries, recent task-card comment previews, per-user unread
    activity markers, daily/weekly/monthly report data, and the mark-read RPC
34. `*_project_team_manager_visibility.sql` — backfills `projects.view = team`
    grants for `team_manager` subjects so department managers see their team's
    projects and worklog even with an `employee` account role
35. `*_organization_soft_delete.sql` — adds `archived_at` / `archived_by`, a
    trigger that keeps org status changes creator-only, and the
    `archive_organization(uuid)` RPC used by «منطقه خطر» in org settings
36. `*_organization_invite_self_signup.sql` — adds
    `preview_organization_invite_public(text)`, the only `anon`-callable RPC:
    it lets a signed-out visitor see the invited org and create an account
    from the invite link (no email/tenant data is exposed)
37. `*_lunch_admin_unrestricted_dates.sql` — lets organization admins
    («مدیر سیستم») and owners reserve on any date, including past dates, while
    preserving menu, closed-day, Friday and category checks
38. `*_lunch_daily_closed_day_overrides.sql` — lets admins and owners reserve
    for employees on past or explicitly closed menu dates from the daily view;
    guest reservations and Friday/no-menu restrictions remain unchanged

## 3. Create employee accounts

The app has no public signup. Accounts are created from a CSV:

```bash
cp supabase/seed/employees.example.csv supabase/seed/employees.csv
# fill in the real list, then:
npm run seed:employees
```

`supabase/seed/employees.csv` is gitignored. Columns:

| column             | meaning                                            |
| ------------------ | -------------------------------------------------- |
| `username`         | what the employee types at login — Persian is fine |
| `full_name`        | display name                                       |
| `employee_code`    | ASCII id, used to build `emp-<code>@<domain>`      |
| `department`       | optional                                           |
| `role`             | `employee`, `manager`, `ceo`, `admin` or `owner`   |
| `initial_password` | initial password, usually the employee number      |
| `phone`            | optional mobile number (stored in `user_metadata`) |

Re-running the script is safe (it updates existing accounts).
Use `-- --reset-password` to reset passwords to the CSV value and force a
password change on next login. Use `-- --org <slug>` (default `kourosh-pars`)
to choose which organization the memberships are written to.

## 4. Roles

| role       | default access                                                       |
| ---------- | -------------------------------------------------------------------- |
| `employee` | lunch, services, config and directory sections + own records         |
| `manager`  | + team reports, team activity, team user list (`team`) and board posts |
| `ceo`      | + read-only reports/user list for the whole company and board posts  |
| `admin`    | + `/admin/menu`, `/admin/services`, the day list, board moderation and member invites |
| `owner`    | everything, including users, the access console and org settings     |

Role is now read from the caller's `organization_members` row (Phase 0). The
legacy `profiles.role` / `app_metadata.role` are kept in sync and only used as a
transitional fallback for accounts that have no membership row yet.

### Organizations (Phase 0 foundation)

- `organizations` (slug, name, status, `settings` jsonb for branding),
  `organization_members` (per-org role, department, seat status) and
  `organization_invites` (hashed, expiring invite tokens).
- Today's data is backfilled into the org `kourosh-pars` / «کوروش پارس» — one
  membership per profile, owner preserved.
- `current_organization_id()` reads the server-set `x-organization-id` header
  and validates membership. Until the app sends the header it falls back to the
  caller's **single** active membership; with two memberships the header is
  mandatory (queries return nothing without it).
- Every tenant table carries `organization_id` with a guard trigger: inserts
  default to the current org (or the only active org for service-role writes),
  updates can never move a row between orgs.
- Resolvers run inside one org: `effective_scope` fails closed without an active
  membership, role/team/manager grants are org-filtered, and `can_view_user`
  only sees people with a membership in the current org.
- `my_organization_by_slug(text)` resolves the `[org]` route segment without a
  header; `my_organizations()` feeds the switcher, `is_org_member`, `org_role`
  and `org_capability_scope` back the guards.
- **Self-service orgs:** any signed-in user can create **one free**
  organization (`create_organization(name, slug)`). The creator becomes its
  owner; the new org gets its `app_settings`, `digital_settings`, data
  categories and role matrix seeded (from «کوروش پارس»), so it is usable
  immediately. `can_create_organization()` drives the picker.
- **Default tenant:** «کوروش پارس» carries `organizations.is_default` (unique,
  and locked against end-user updates by a trigger). `/` opens it whenever the
  caller is a member, the switcher and `/orgs` flag it first, and profiles
  created after the backfill are added to it so nobody is organization-less.
- **Invites:** `/[org]/admin/members` creates hashed, expiring invite links
  (`org.members.invite`) and manages member role/status (`org.members.manage`).
  Only an md5 digest is stored, the raw token is shown once, and
  `/join/[token]` accepts it — email-bound when set, with expiry and max-uses
  enforced. Signed-out visitors round-trip through `/login?next=/join/…`.
- **Branding:** `organizations.settings` holds `logo_url`, `tagline` and
  `background_color` (the colour behind the logo tile), edited by `org.manage`
  holders at `/[org]/admin/settings`. Logos can be uploaded to the public
  `org-assets` bucket (PNG/JPG/WebP/SVG, ≤512 KB) or given as a URL; an empty
  logo renders the portal mark (`/logo/logo.png`) and an empty colour keeps the
  tile transparent.
- Routes are tenant-scoped: `/` → the default org (else the first active org,
  else `/orgs`), `/[org]` (home tabs), `/[org]/directory`, `/[org]/admin/...`;
  the sidebar header has the org switcher.
- New capabilities: `org.manage`, `org.members.invite`, `org.members.manage`.

Authorization lives in `auth.users.raw_app_meta_data.role` (mirrored on
`profiles.role`). Only the service role can change it, which is why role
assignment runs through a server action rather than RLS.

### Layered access (`access_grants`)

Scopes are `none | self | team | all`. Access resolves four layers, in order:

```
role grant ──▶ team grants ──▶ team-manager grants ──▶ person exception
```

- **Role** — the matrix on `/admin/permissions` (base for everyone with that role).
- **Team** — grants for the team a person belongs to (`profiles.department_id`).
- **Team manager** — grants for the team(s) where `departments.manager_id = user`.
  Being assigned as a manager is enough; the profile role can stay `employee`.
  New teams are seeded with the current `manager` role grants (and existing
  teams without manager grants are backfilled), so a new manager immediately
  gets team reports and team activity. The owner can then edit or deny them.
- **Person** — an explicit exception. `mode = 'grant'` sets the scope (can widen
  or narrow), `mode = 'deny'` forces `none`.

Grants in the first three layers widen the result (widest scope wins). A
`deny` in a team or team-manager layer **overrides** the broader result, which is
how a team or its manager can be restricted below the role default. The person
exception is checked last and can allow or deny. Owners always resolve to `all`
and cannot be locked out.

Default role matrix (owner is always `all`):

| capability                                                        | employee | manager | ceo  | admin |
| ----------------------------------------------------------------- | -------- | ------- | ---- | ----- |
| `lunch.view` / `services.view` / `config.view` / `directory.view` | all      | all     | all  | all   |
| `reports.lunch` / `reports.services`                              | none     | team    | all  | all   |
| `team.activity`                                                   | none     | team    | all  | all   |
| `users.view`                                                      | none     | team    | all  | none  |
| `menu.manage` / `lunch.manage` / `services.manage`                | none     | none    | none | all   |
| `digital.manage`                                                  | none     | team    | none | all   |
| `users.manage` / `permissions.manage` / `teams.manage`            | none     | none    | none | none  |

Category-aware capabilities (`lunch.view`, `menu.manage`, `reports.lunch`,
`services.view`, `services.manage`, `reports.services`) accept an extra
`category_id`.

Management pages (owner only by default):

| page                             | what it edits                                                         |
| -------------------------------- | --------------------------------------------------------------------- |
| `/admin/permissions`             | role matrix + category registry                                       |
| `/admin/permissions/teams/[id]`  | team settings, member grants, manager grants, per-category allow/deny |
| `/admin/permissions/people/[id]` | person exceptions and the effective-access preview                    |

SQL helpers: `effective_scope(cap, category_id, user_id)`,
`capability_scope(cap)`, `category_scope(cap, category_id)`,
`has_capability(cap)`, `has_full_capability(cap)` (all policy-facing),
`my_effective_access()`, `effective_access_for(user_id)`,
`team_department_ids()`, `can_view_user(user_id, cap)`, `can_view_service`,
`can_order_service` and `lunch_day_category(date)`. The app mirrors the
defaults in `lib/auth/scopes.ts`, so everything keeps working before this
migration is applied.

### Data categories (`access_categories`)

Categories live in one registry (`module`, `slug`, `name`, `sort_order`,
`is_active`) and are referenced from `services.category_id`,
`weekly_menu.category_id` and `menu_overrides.category_id`. A missing category
grant means “follow the capability scope”; a category grant/deny overrides it
for that row. RLS enforces the result for listing, ordering, booking and
reports.

Adding a category-aware module later:

1. Add a `category_id uuid references public.access_categories (id)` column to
   the module's table.
2. Add the module key to `lib/auth/scopes.ts` (`CATEGORY_MODULES` and
   `CATEGORY_MODULE_LABELS`), and insert the module's capabilities into
   `access_capabilities` with `category_module = '<module>'`.
3. Gate reads/writes with `public.category_scope('<capability>', category_id)`
   (or `can_view_category`); the owner console picks the new module up
   automatically.

### Teams (`departments`)

`departments(name, manager_id)` groups employees for `scope = team`.
`profiles.department_id` points at a team and is backfilled from the old
free-text `profiles.department`. A manager who manages no team falls back to
their own text department.

Bootstrap the first owner: apply `*_roles_and_admin.sql`, set the account's
role to `owner` in `supabase/seed/employees.csv`, then run the provisioning
script again (it updates existing users), and sign out/in so the JWT carries
the new claim:

```csv
username,full_name,employee_code,department,role,initial_password
اشکان صادقی,اشکان صادقی,100101,فناوری اطلاعات,owner,100101
```

```bash
npm run seed:employees
```

Pure-SQL alternative:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"owner"}'::jsonb
where email = 'emp-100101@staff.local';

update public.profiles set role = 'owner' where email = 'emp-100101@staff.local';
```

After that, the owner promotes everyone else on `/admin/users`. Role changes
require the affected user to sign out and back in (JWT claims are cached).

## 5. Booking rules

Encoded in `public.can_reserve(date)` and mirrored in the UI:

- open from `today + min_lead_days` (default 1, so today is closed)
- open until `today + max_advance_days` (default 14)
- never Friday (`service_weekday = 6`)
- never a date marked `is_closed` in `menu_overrides`
- only when a menu exists (override row or enabled weekly row)
- other roles can cancel from today onward; admins and owners can cancel past
  reservations too
- organization admins (`admin`, «مدیر سیستم») and owners may reserve on any
  date, including past dates and dates outside the configured booking window;
  Friday, closed-day, missing-menu and category restrictions still apply
- In `/admin/lunch?view=daily`, admins and owners can select past dates and
  reserve for employees on dates explicitly marked closed in menu overrides.
  Friday and dates with no menu remain unavailable; guest booking keeps its
  normal date and menu rules.

For other roles, `/admin/daily` is the exception to the lead time: anyone who
can open it (`reports.lunch`, including `lunch.manage`) may add or cancel meals
for the people in their scope **today** until 11:00 Tehran, enforced by
`public.can_manage_reservation_day(date)` and `public.before_lunch_cutoff()`.
After 11:00 today closes and the `min_lead_days` window applies again. The
other roles on the employee home tab stay `min_lead_days`-only; guests stay
`lunch.manage`-only and share the same cutoff.

Tune the window without deploying:

```sql
update public.app_settings
set min_lead_days = 1, max_advance_days = 14
where id = 1;
```

## 6. Services (coffee, tea, …)

Every perk the company provides lives in `services`, and daily orders live in
`service_orders` (one row per employee, service and day, price snapshotted per
unit). Employees order from the «سرویس‌ها» tab; orders are **today only**.

- `services`: `slug`, `name`, `unit_label`, `price_irt`, `max_per_day`,
  `is_active`, `sort_order`
- `prepare_service_order()` enforces today-only, the daily cap, an active
  service, and always copies the catalogue price
- Managers see `reports.services` scoped to their team; admins/owners manage
  the catalogue on `/admin/services`

Add a service (or use the form on `/admin/services`):

```sql
insert into public.services (slug, name, unit_label, price_irt, max_per_day, sort_order)
values ('tea', 'چای', 'لیوان', 15000, 5, 20);
```

`*_services_catalog.sql` moves any rows from the old `coffee_orders` table into
`service_orders` and then drops it, so the coffee history survives.

## 7. Day list & Excel export

`/admin/daily` is the page for whoever handles lunch that day:

- shows every employee in scope (team for managers, everyone for admins) with
  their reservation status for the selected day
- with `lunch.manage`, staff can reserve or cancel food for any employee; the
  booking window (`can_reserve`) still applies
- refreshes itself every 20 seconds and can export the list as CSV that opens
  directly in Excel (UTF-8 BOM, Persian headers) via
  `/admin/daily/export?d=YYYY-MM-DD`

## 8. Colleague directory

`/directory` lists every active employee with unit, role and phone (read from
`auth.users` metadata by the server), marks the viewer's teammates, and has a
search box. It is available to every signed-in user, which is why it uses the
service role server-side instead of relaxing the `profiles` RLS policies.

## 9. Digital configs (V2Ray)

Employees get a V2Ray subscription on the company's 3x-ui panel; the tab is
«کانفیگ» (`?tab=config`). The panel client name is the employee's full name.

- `v2ray_configs` — one row per panel client (`client_id`, `sub_id`, `email`,
  `inbound_ids`, `status`). Several rows per person when their quota allows.
- `v2ray_quotas` — how many configs a user may own (default 1). Managers can
  raise it for their team up to `digital_settings.manager_quota_cap`; the owner
  is unlimited.
- `digital_settings` — default inbounds for employees, self-service toggle,
  manager quota cap, optional subscription base URL.
- Creating a config logs into the panel, adds the same client (uuid + subId) to
  each chosen inbound, then records the row; any panel failure rolls back the
  clients it already added.
- Node choice: full-scope staff (`digital.manage = all`, i.e. owner/admin) can
  pick specific inbounds or all of them; everyone else uses the configured
  defaults, falling back to every enabled inbound.
- The subscription link is `<sub-base>/<subId>` where `<sub-base>` is, in
  order: the `digital_settings.sub_base_url` override, an absolute
  `XUI_SUB_BASE_URL`, or the address auto-detected from the panel's settings
  API (`subDomain`/`subPort`/`subPath` — e.g.
  `https://panel-host:2096/random-token`). No `/sub/` segment is assumed.
- Writes always run server-side with the service role; RLS only exposes the
  rows the viewer may see (own rows or the `digital.manage` scope).
- `/admin/config` lists configs in scope, creates/revokes them, edits quotas and
  the panel defaults.

## 10. Forms and requests

`/[org]/forms` is the employee request area; `/[org]/forms/new` is the
composer and `/[org]/forms/[id]` shows the form, attachments, signatures and
timeline. `/[org]/forms/[id]/print` is the A4 print/PDF route (outside the org
shell, so it prints without the sidebar).

- Built-in templates live in `lib/forms/templates.ts` (general request, leave,
  purchase, mission). `/admin/forms` (`forms.manage`) can add custom templates
  to `form_types`; a custom row with the same slug overrides the built-in one.
  Submissions snapshot the template title, field definitions and answers, so a
  later template edit never changes an already-printed form.
- Workflow: the requester signs and submits → the team manager
  (`departments.manager_id`, `forms.approve`) approves and chooses the final
  role, or rejects → someone with `forms.review` and the routed role (or
  `forms.manage`) makes the final decision. If the requester has no team
  manager, the form skips straight to the routed reviewer. The requester may
  cancel while the form is still open.
- Statuses: `pending_manager`, `pending_review`, `approved`, `rejected`,
  `cancelled`. All transitions run through security-definer RPCs
  (`submit_form`, `decide_form_manager`, `decide_form`, `cancel_form`), which
  validate the capability, the signer and the current status atomically.
- Signatures are PNG data URLs captured in the browser (typed name + drawn
  signature); they render on the detail page and in the printout.
- Attachments use the private `form-attachments` bucket. The browser gets a
  short-lived signed upload URL from `createFormUploadTarget`, uploads directly
  (bypassing the 1 MB Server Action body limit, 5 files × 5 MB), and the
  metadata is recorded with the submission. Reads use one-hour signed URLs;
  images are printed inline and other files are listed on the attachment page.
- RLS: the requester, the assigned manager, team approvers and the routed
  reviewer role can read a form; nobody can write the status columns directly.
  The sidebar only shows «فرم‌ها» with `forms.view`.

Verify after applying:

```sql
select key, scopes from public.access_capabilities where group_key = 'forms';
select id, public, file_size_limit from storage.buckets
where id = 'form-attachments';
select subject, status, manager_name, target_role from public.form_submissions;
select action, actor_name from public.form_events order by created_at;
```

## 11. Projects & the simple todo list

`/[org]/projects` is the work dashboard; `/[org]/projects/new` creates a
project and `/[org]/projects/[id]` holds the member list and the task list.
`/[org]/tasks` is the cross-project «کارهای من» view. This is the Phase 1
foundation plus the simple todo list that previews Phase 3 cards; boards and
columns remain Phase 2.

- Visibility has two combinable modes stored in `project_members`:
  `user_id` (one individual) or `department_id` (a whole team). Team access is
  dynamic — people who join the team later see the project too.
- `can_view_project()` resolves:
  - the creator and direct/team members;
  - a manager whose `projects.view` scope is `team` **and** the project
    involves one of their managed/own teams (a team member is in the project or
    the project is granted to that team);
  - `projects.view = all` (CEO/admin/owner), who see every project.
- `projects.view` defaults: employee `self`, manager `team`, CEO/admin `all`.
  `projects.manage = all` (admin/owner) manages any project; creators always
  manage their own project. Creating a project is open to any `projects.view`
  user; the creator is stored as a direct member.
- `project_tasks` is intentionally simple: title, description, todo/doing/done,
  priority, assignee, due date, completed timestamp. Task access inherits the
  project; any project viewer can add/edit tasks, while delete is limited to the
  task creator or a project manager/admin. Assignees must be project members.
  `/[org]/tasks` offers search, status/priority/due/project filters and a
  me/team/all scope (the latter two require manager/CEO scopes).
- Every project mutation goes through the migration's security-definer RPCs
  (`create_project`, `update_project`, `set_project_archived`,
  `add_project_members`, `remove_project_member`); tasks use project-scoped RLS.

Verify after applying:

```sql
select key, scopes from public.access_capabilities where group_key = 'projects';
select role, capability, scope from public.access_grants
where subject_type = 'role' and capability like 'projects.%';
-- as an employee: only projects they belong to
select name from public.projects;
-- as a manager: projects involving their teams are included
select public.can_view_project('<project-uuid>');
```

## 12. Verify

```sql
select public.can_reserve(current_date);          -- false
select public.can_reserve(current_date + 1);      -- true
select public.can_reserve(current_date + 14);     -- true
select public.can_reserve(current_date + 15);     -- false
-- As an organization admin or owner, otherwise available past dates are true.
select * from pg_policies where schemaname = 'public';
```

Layered access checks (run in the SQL editor as `postgres`; replace the ids):

```sql
-- effective scope for a specific person (owner bypass, role, team, manager, person)
select public.effective_scope('reports.lunch', null, '<user-uuid>');
select public.effective_scope('services.view', '<category-uuid>', '<user-uuid>');

-- person exception beats a team deny
insert into public.access_grants (subject_type, user_id, capability, mode, scope)
values ('user', '<user-uuid>', 'lunch.view', 'deny', 'none');

-- team deny narrows the role baseline
insert into public.access_grants
  (subject_type, department_id, capability, mode, scope)
values ('team', '<team-uuid>', 'services.view', 'deny', 'none');

-- owner is always all
select public.effective_scope('permissions.manage', null, '<owner-uuid>');
```

Also confirm the seeded defaults survived the migration:

```sql
select role, capability, scope
from public.access_grants
where subject_type = 'role' and role = 'manager'
order by capability;
```

## Notes

- Authorization uses `app_metadata.role`, never `user_metadata` (user editable).
- Profile and reservation reads are scoped by `can_view_user`: everyone sees
  their own rows, a `team` scope covers the teams the user manages **and** their
  own team, and `all` covers the whole company.
- Service orders follow the same scoping, so the reports can aggregate while
  each employee only sees their own orders. A denied category is filtered in
  both the catalogue and the reports.
- Role changes still require a new sign-in (JWT claims are cached), while team
  membership, team grants and person exceptions apply on the next request.
- `profiles` only lets employees update `full_name`, `avatar_url` and
  `department`; usernames and the `must_change_password` flag are only writable
  by the service role (the change-password action clears the flag server-side).
- `access_grants`, `access_categories` and `access_capabilities` are readable by
  permission managers; `effective_access_for` refuses to reveal another person's
  scopes unless the caller has `permissions.manage = all`.
- Initial passwords must be at least 6 characters (Supabase Auth minimum), so
  employee numbers shorter than that need a prefix or a longer code.
- `resolve_login_email` is callable by `service_role` only.
- Phone/OTP auth is not enabled: self-hosted GoTrue supports it, but it needs
  an SMS provider configured in `supabase/config.toml` and the environment.
- Regenerate types with `npm run db:types` after linking a project; the
  hand-written `lib/supabase/types.ts` can then be diffed/replaced.
