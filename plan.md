# Plan — Supabase Auth + Lunch Backend

Status: **implemented** (pending `npm run build` / live-database verification).

Goal: replace every hardcoded value in the lunch dashboard (user, menu, price,
reservations) with real Supabase data, and add username/password auth for
pre-provisioned employees.

## Decisions

- **Accounts:** created by admins from a CSV; no public signup. Login takes the
  employee username (Persian allowed), stored as `profiles.username` plus a
  unique normalized `username_key`. A synthetic ASCII email
  (`emp-<employee_code>@<domain>`) is what Supabase Auth actually stores.
- **Username → email lookup:** server-side only, via
  `resolve_login_email(...)` executed with the service-role key. The anon key
  cannot enumerate employees.
- **Password:** initial password comes from the CSV (the employee number).
  `profiles.must_change_password` forces `/change-password` on first login.
  Usernames are immutable (column-level grants).
- **Phone/OTP auth:** not enabled — self-hosted GoTrue supports it but requires
  an SMS provider. The identifier layer is isolated so this can be swapped.
- **Roles:** `employee` / `admin` stored in JWT `app_metadata.role` (mirrored on
  `profiles.role`) so RLS never has to trust `user_metadata`.
- **Booking window:** rolling; open from `today + 1` through `today + 14`,
  Fridays and closed dates excluded. Enforced in SQL (`can_reserve`) and UI.
- **Menu model:** weekday template (`weekly_menu`, 0 = Sat … 6 = Fri) plus
  per-date `menu_overrides`.
- **Dates:** Postgres `date` (Tehran calendar day) converted with the existing
  Persian calendar helpers.
- **Cancelling:** allowed from today onward (hard delete).
- **Price:** snapshotted per reservation (`price_irt`) on insert.

## Delivered

### Database (`supabase/`)

| file                                        | contents                                                                                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `migrations/…_init_lunch_schema.sql`        | `normalize_username()`, `profiles`, `app_settings`, `weekly_menu`, `menu_overrides`, `lunch_reservations`                                    |
| `migrations/…_lunch_functions_triggers.sql` | `today_tehran`, `service_weekday`, `is_admin`, `can_reserve`, `resolve_login_email`, auth-user trigger, price trigger, `updated_at` triggers |
| `migrations/…_lunch_rls_policies.sql`       | anon lockdown, column-level grants, owner-or-admin policies                                                                                  |
| `migrations/…_seed_reference_data.sql`      | price/window row and the six weekday meals                                                                                                   |
| `seed/employees.example.csv`                | provisioning template                                                                                                                        |
| `README.md`                                 | setup, migration order, provisioning, verification                                                                                           |

### App

- `lib/supabase/{client,server,admin,proxy,types,models,env}.ts`
- `proxy.ts` — Next 16 proxy (not `middleware.ts`) refreshing the session with
  `getClaims()` and guarding every route except `/login`.
- `lib/auth/session.ts` — `getClaims`, `requireUser`, `getCurrentProfile`
  (`use cache: private`).
- `app/login/*` — username/password form (`useActionState`), server action.
- `app/change-password/*` — forced password change.
- Route shell moved to `app/(app)/layout.tsx`; the root layout now only holds
  `<html>`, fonts and the RTL toaster.
- `app/(app)/layout.tsx` sets `export const instant = false` and blocks on the
  session. Wrapping the sidebar in `<Suspense>` inside `SidebarProvider` caused
  a production hydration mismatch, so the shell renders on the server instead.
- `app/(app)/page.tsx` calls `await connection()` before reading `searchParams`
  or the current Persian date; otherwise Cache Components flags `new Date()`
  during prerendering.
- `app/(app)/page.tsx` — reads `?y=&m=`, loads the month behind `<Suspense>`,
  renders the lunch dashboard.
- `lib/data/lunch.ts` — month payload (price, weekly menu, overrides, closed
  dates, reservations, window).
- `lib/lunch/actions.ts` — `toggleReservation` server action with optimistic UI.
- Removed: `DEFAULT_WEEKDAY_MENU`, `PRICE_PER_DAY`, the sample sidebar user,
  `app/dashboard/page.tsx`, `components/nav-projects.tsx`,
  `components/team-switcher.tsx`, `components/lunch/Header.tsx`.

## Dashboard UX

- Sidebar collapses to a 64px icon rail (`collapsible="icon"`), toggled from the
  header trigger, the rail, or Ctrl/Cmd+B. The state is persisted in the
  `sidebar_state` cookie and read server-side in `app/(app)/layout.tsx` so the
  first paint matches. Collapsed nav renders icon-only links with tooltips and
  hides the brand text and user chevron.
- On mobile the sidebar becomes a Sheet opened by the same header trigger.
- The month grid is **read-only below 768px**: tapping a cell selects that day
  in the card and scrolls to it, but never writes a reservation.
- The day card is a carousel: prev/next arrows, swipe (left = next), a
  "N از M روز کاری" counter, and horizontal day chips with reserved dots. It is
  the primary booking surface on mobile and sits above the grid there.
- `findGregorianDateForPersian` now searches whole days anchored at midnight
  UTC. The old arbitrary-time binary search skipped the window before the
  Tehran day boundary and returned the same fallback date for ~2 days per
  month, which caused duplicate React keys and could have stored reservations
  against the wrong date.

## Admin area & roles

Four roles, ordered `employee < manager < admin < owner`:

| role       | access                                                             |
| ---------- | ------------------------------------------------------------------ |
| `employee` | menu + own reservations                                            |
| `manager`  | + `/admin` report (all reservations, staff directory)              |
| `admin`    | + `/admin/menu` (weekly menu, overrides, price and booking window) |
| `owner`    | + `/admin/users` (assign roles)                                    |

- Migration `*_roles_and_admin.sql` widens the role check, adds
  `current_app_role()`, `is_manager()`, `is_admin()` (admin+owner) and
  `is_owner()`, and lets managers read all profiles/reservations for reporting.
- `lib/auth/roles.ts` mirrors the hierarchy in the app; `requireStaff()`,
  `requireAdmin()` and `requireOwner()` guard the admin routes and every admin
  server action.
- Sidebar is organised into categories, filtered by role: «خدمات کارکنان»
  (everyone), «گزارش‌ها» (manager+), «مدیریت» (admin+, with a users entry only
  for the owner). Rows carry a small tag (رزرو/گزارش/تنظیمات/نقش‌ها), the
  management category shows the current role, and the user menu shows a role
  badge. Collapsed mode links to each category's first page.
- `/admin` — KPIs (reservations, distinct employees vs active profiles, total
  cost, average per meal), per-day breakdown with dishes and a per-employee
  summary.
- `/admin/menu` — service settings (price, lead days, max advance), the seven
  weekday menu cards and per-date overrides with add/edit/delete.
- `/admin/users` (admin + owner) — full user management: create accounts
  (admin/owner sets the initial password and the employee must change it on
  first login), edit name/department/phone/role/active state, and delete with a
  confirmation. Shows username, employee code, phone (in `user_metadata`), last
  sign-in (from `auth.users`), created date and the synthetic login email.
  Admins can manage every account except owners and cannot assign the owner
  role; the owner can do everything, with self-demotion and last-owner guards.
- `scripts/provision-employees.mjs` accepts all four roles; the seeded account
  is the owner.

## Services (coffee, tea, …)

- `*_services_catalog.sql` replaces the coffee-only tables with:
  - `services(slug, name, unit_label, description, price_irt, max_per_day,
is_active, sort_order)` — everything the company provides,
  - `service_orders(user_id, service_id, service_date, quantity,
unit_price_irt)` with one row per employee/service/day,
  - `prepare_service_order()` (today-only, daily cap, active service, price
    always copied from the catalogue) and RLS: own rows + scoped reads via
    `can_view_user(user_id, 'reports.services')`,
  - a coffee row seeded from the old `app_settings` values, the old
    `coffee_orders` rows migrated and the table dropped.
- Employees use the «سرویس‌ها» tab (`?tab=services`) instead of a coffee-only
  tab: one card per active service with a ± stepper, daily cap, unit price,
  today's cost and monthly totals.
- `/admin/services` shows monthly totals per service, daily and per-employee
  breakdowns; with `services.manage` the page also hosts the catalogue CRUD
  (add/rename/price/cap/active/sort, delete).
- Both the tab and the report degrade gracefully with a migration hint when the
  catalogue is missing.

## Day list & Excel export

- `*_lunch_day_management.sql` adds the `lunch.manage` capability and the RLS
  policies that let those users insert/delete reservations for other
  employees; `set_reservation_price()` now also enforces `can_reserve()` for
  staff bookings made on someone else's behalf.
- `/admin/daily` (sidebar: «لیست روز ناهار») shows the selected day's dish,
  reserved/total headcount and cost, and every employee in scope with a
  one-click reserve/cancel action (confirmation on cancel).
- Day chips cover the whole booking window, closed days are visibly disabled,
  and the page refreshes itself every 20 seconds for a live view.
- `/admin/daily/export?d=YYYY-MM-DD` returns the list as UTF-8-BOM CSV
  (Excel-safe Persian) with date, dish, rows and totals.

## Colleague directory

- `/directory` (sidebar: «همکاران») lists every active employee with unit,
  role and phone, highlights teammates, and supports server-side search.
- Phones live in `auth.users.user_metadata`, so the loader uses the service
  role server-side and only returns safe columns; `profiles` RLS stays strict.

## Teams, CEO role & permission matrix

- Migration `*_teams_and_permissions.sql` adds:
  - `ceo` to the role check and the signup trigger,
  - `departments(name, manager_id)` + `profiles.department_id`, backfilled from
    the legacy free-text `profiles.department`,
  - `role_permissions(role, capability, scope)` seeded with the defaults below,
  - helpers `capability_scope`, `has_capability`, `has_full_capability`,
    `managed_department_ids` and `can_view_user(user_id, capability)`,
  - RLS rewrites: `profiles` / `lunch_reservations` / `service_orders` selects
    go through the scoped `can_view_user`, menu + settings writes require
    `menu.manage` / `services.manage`, `departments` and `role_permissions` are
    owner-only writes.
- Capabilities: `reports.lunch`, `reports.services`, `users.view`,
  `menu.manage`, `lunch.manage`, `services.manage`, `users.manage`,
  `permissions.manage`, `teams.manage`. Scopes: `none | self | team | all`;
  manage capabilities are `none | all` only.
- Defaults: manager → reports + users.view = `team`; ceo → reports + users.view =
  `all`; admin → reports `all` + menu/lunch/services `all`; owner → `all`
  implicitly.
- App layer:
  - `lib/auth/scopes.ts` (client-safe catalogue, labels, defaults) and
    `lib/auth/permissions.ts` (`getMyAccess()` cached per request with graceful
    defaults when the migration is missing, `requireCapability`,
    `requireFullCapability`).
  - `lib/data/scope.ts` filters profiles by scope (department id, falling back to
    the text department), `lib/data/profiles.ts` tolerates a database without
    `profiles.department_id`.
  - Sidebar categories and tags are capability-driven (e.g. «گزارش‌ها · تیم من»).
  - `/admin/permissions` (owner): the full role × capability matrix in one form
    plus team creation, renaming, manager assignment and deletion.
  - `/admin` and `/admin/services` gained a department filter; `/admin/users`
    gained role/department/search filters, a team-aware department input and
    capability-gated create/edit/delete.
  - Data scoping is enforced in the loaders _and_ in RLS, so a manager cannot
    read another team's rows even with a crafted request.

## Layered access, data categories & team activity

- Migration `*_layered_access_and_categories.sql` replaces `role_permissions`
  with `access_grants(subject_type ∈ role/team/team_manager/user, capability,
category_id, mode, scope)` plus the `access_capabilities` catalogue and the
  shared `access_categories` registry. Existing role rows are copied before the
  old table is dropped.
- Resolution: role → team → team-manager → person. Grants widen (widest wins),
  a deny at the team/manager layer overrides the broader scope, the person
  exception is final, and `owner` bypasses everything. `effective_scope`,
  `category_scope`, `my_effective_access` and `effective_access_for` live in SQL
  so the app and RLS cannot drift. The resolver functions are finalised in
  `*_access_deny_precedence.sql` (denies override, grants widen).
- New employee sections: `lunch.view`, `services.view`, `config.view`,
  `directory.view` (none/all) and `team.activity` (none/team/all). The sidebar,
  home tabs and route guards use them, so a team can be given or denied a whole
  section. A category-only grant still opens the section with just those items.
- Categories are hard-enforced in RLS and in the booking/ordering rules:
  `services`, `weekly_menu` and `menu_overrides` carry `category_id`;
  `can_reserve`, `can_order_service`, `prepare_service_order` and the report
  policies check the resolved category scope. The owner console manages the
  registry, and `README` documents how a future module opts in.
- Manager team scope is now “managed teams ∪ own team” in both
  `can_view_user` and `lib/data/scope.ts`.
- Owner console split into `/admin/permissions` (role matrix + categories),
  `/admin/permissions/teams/[id]` (team settings, member grants, manager grants,
  per-category allow/deny) and `/admin/permissions/people/[id]` (person
  exceptions + effective-access preview). Saves go through the atomic
  `set_role_grants` / `set_subject_grants` RPCs.
- `/admin/team` (sidebar: «فعالیت تیم») shows per-member summary cards and a
  filterable feed of lunches, service orders and config creations for the
  selected Persian month, scoped to the manager's teams.
- Assignment as a team manager grants team-manager access even when the profile
  role is still `employee`; the sidebar user menu shows «مدیر تیم» for them.
- `/admin/users` links each account to its exception page; admin-area access
  checks only admin capabilities, so the new employee sections cannot leak
  `/admin`.

## Digital configs (V2Ray)

- Migration `*_digital_configs.sql` adds `digital.manage`, `digital_settings`
  (default inbounds, self-service toggle, manager quota cap, sub base URL),
  `v2ray_quotas` (configs per employee, default 1) and `v2ray_configs`
  (one row per panel client).
- `lib/v2ray/xui.ts` is a small 3x-ui client: cookie login, inbound list,
  `addClient` / `delClient`, subscription URL builder. Credentials come from
  `XUI_BASE_URL` / `XUI_USERNAME` / `XUI_PASSWORD` (+ optional
  `XUI_SUB_BASE_URL`); without them the tab shows a setup notice.
- `lib/digital/provision.ts` creates the client (name = employee's full name,
  same uuid + subId on every chosen inbound), rolls back panel clients if any
  step fails, and enforces quotas: default 1 per employee, managers raise it up
  to `manager_quota_cap`, owner unlimited.
- New «کانفیگ» tab (`?tab=config`) lists the user's subscriptions with copy/open
  links and, when self-service is on and quota allows, a create button.
- `/admin/config` (digital.manage) shows configs in scope with revoke, node
  pickers (owner/admin can choose any or all inbounds), the panel defaults form
  and a per-employee quota editor.

## Organization board

- `*_org_board.sql` adds `org.board.view` (everyone) and `org.board.manage`
  (admin) plus `org_board_posts(title, body, is_pinned, pinned_at, pinned_by)`.
  RLS: any active employee reads; authors edit/delete their own unpinned posts;
  admins pin, unpin and moderate.
- `*_org_board_post_tags.sql` adds `org.board.post` (manager/ceo/admin by
  default) so writing is no longer implied by reading, plus an optional `tag`
  (`urgent`, `new`, or a role name) rendered as a badge on each message. The
  insert/update/delete policies for authors now check `org.board.post`;
  pinning still needs `org.board.manage`. Both rights appear in the «برد
  سازمان» group of the access console.
- `/org` (sidebar: «سازمان › برد») is the default organization page: overview
  KPIs (active staff, teams, today's lunch reservations, today's service
  orders, active configs) and the pinned/recent messages.
- `lib/data/org-board.ts` loads counts with the service role (aggregates only)
  and degrades with a migration hint when the table is missing;
  `app/(app)/org/actions.ts` validates and re-checks capabilities, then
  `revalidatePath("/org")`.
- The page renders behind `<Suspense>` + `await connection()` and refreshes
  itself every 45 seconds, so the numbers stay current during use.
- `*_org_events.sql` adds `org.events.manage` and `org_events`: one main event
  (`is_main`, enforced by a partial unique index) plus upcoming events. RLS
  reads with `org.board.view`, writes with `org.events.manage`; the atomic
  `set_main_org_event(uuid)` RPC swaps the main event.
- The board shows the main event (title, description, date) with a live
  day/hour/minute/second countdown (`components/org/event-countdown.tsx`, client
  tick after hydration) and a smaller list of upcoming events underneath.
- `/admin/events` (sidebar: «مدیریت › رویدادها», `org.events.manage`) creates,
  edits, pins as main and deletes events. Event start times are entered as
  Tehran wall-clock date + time and stored as `timestamptz` (`+03:30`, no DST).
- Dates use the shared `ShamsiDatePicker`: a Shamsi (Jalali) day/month/year
  picker with a «میلادی» toggle, so both calendars are available; the hidden
  field still posts the Gregorian `YYYY-MM-DD` the action validates.
- Fonts: Portal Sans and the Estedad + Outfit pairing were both rejected after
  visual review. The app now uses **Vazirmatn Soft** (the rounded Vazirmatn
  variant: round dots, stroke ends and corners) from the `vazirmatn-soft` npm
  package, imported as global CSS in `app/layout.tsx`; `--font-sans` is
  `"Vazirmatn Soft" → Vazirmatn → sans-serif`. `public/fonts/portal-sans.*`
  stays on disk but is unused.
- The capability is part of the permission matrix («برد سازمان» group), so the
  owner console can grant or deny it per role/team/person (view, post and
  manage are separate rows).

## Same-day lunch cutoff

- `*_lunch_same_day_cutoff.sql` adds `before_lunch_cutoff()` (Tehran wall clock
  before 11:00) and folds it into `can_manage_reservation_day`, so same-day
  meals close at 11:00. Employees keep the `min_lead_days` window (tomorrow
  onward) on the home tab.
- `*_lunch_daily_scoped_reservations.sql` makes `/admin/daily` the reservation
  console: `reports.lunch` holders add/cancel meals for the people in their
  scope (scoped insert/delete policies via `can_view_user`), and the owner /
  `lunch.manage` keep full-organization rights plus guest management.
- `set_reservation_price` applies the manager window to `reports.lunch` and
  `lunch.manage`, and `min_lead_days` to everyone else;
  `lunch_guests_insert_staff` shares the cutoff.
- `lib/data/admin-daily.ts` and `components/admin/daily/*` mirror the cutoff
  with `isBeforeTehranHour(11)`; after 11:00 the reserve button is disabled and
  the page explains why.
- The employee lunch dashboard gives `admin` («مدیر سیستم») and `owner`
  unrestricted booking dates, including past dates; SQL keeps Friday, closed,
  menu and category checks in force. Other roles retain their configured
  booking window.
- The daily lunch view lets admins/owners select any date and reserve for
  employees on past or explicitly closed menu dates; Friday/no-menu days and
  guest booking retain their existing restrictions.

## Organizations — Phase 0 foundation (parts 1–2)

- `*_organizations_foundation.sql` adds `organizations`, `organization_members`
  and `organization_invites`, backfills «کوروش پارس» (`kourosh-pars`) and one
  membership per profile (role, department, employee code, active/suspended).
- `current_organization_id()` reads the server-set `x-organization-id` header
  and validates membership; without the header it falls back to the caller's
  **single** active membership so the pre-refactor app keeps working. Also adds
  `is_org_member`, `org_role`, `org_capability_scope` and `my_organizations()`.
- The SQL role now comes from `organization_members` (JWT `app_metadata.role`
  is only a transitional fallback). `/admin/users` role/department/active
  changes and `scripts/provision-employees.mjs` keep the membership row in sync;
  the script gained `--org <slug>` (default `kourosh-pars`).
- New capabilities `org.manage`, `org.members.invite`, `org.members.manage`
  (and the platform-level `org.create` catalogue row, granted to nobody) appear
  in the «سازمان و اعضا» group of the access console.
- `*_organizations_tenant_scoping.sql` adds `organization_id` to departments,
  app settings, menus/overrides, reservations/guests, services/orders, digital
  settings/quotas/configs, access categories/grants and board/events; composite
  keys, per-org indexes and a guard trigger that fills (and locks) the org.
  Resolvers (`effective_scope`, `can_view_user`, `can_reserve`,
  `prepare_service_order`, `set_role_grants`, `set_main_org_event`, …) and every
  RLS policy now resolve inside `current_organization_id()`; category-scoped
  visibility is preserved.
- App groundwork: `createClient(organizationId)` sends the validated
  `x-organization-id` header, `getMyAccessForOrg` / `requireOrgCapability` /
  `requireOrgFullCapability` resolve per org, and `lib/auth/active-org.ts`
  (`listMyOrganizations`, `getActiveOrganization`, `requireActiveOrganization`)
  backs the `[org]` layout.
- `*_organization_creation.sql` adds the `organizations.plan` column and the
  `create_organization(name, slug)` RPC: any signed-in user gets **one free
  organization** (owner membership, seeded settings/categories/role matrix),
  gated by `can_create_organization()`.
- `*_organization_default_org.sql` marks «کوروش پارس» as the default tenant
  (`organizations.is_default`, unique and locked against end-user updates): `/`
  opens it for members, the switcher and `/orgs` flag it first, profiles created
  after the foundation backfill are backstopped into it, and
  `create_organization()` no longer copies category-level role grants that point
  at the template org's categories.
- `*_organization_invites_flow.sql` plus `/[org]/admin/members` and
  `/join/[token]`: invite links store only an md5 digest and are shown once;
  acceptance enforces expiry, max uses and optional email binding, while
  `org.members.manage` covers role changes, suspension and removal (owners are
  protected and self-edits are blocked).
- `*_organization_branding.sql` + `*_organization_logo_bucket.sql` add org
  branding: `organizations.settings.logo_url`/`tagline`/`background_color`
  edited at `/[org]/admin/settings` (`org.manage`), with logos either uploaded
  to the public `org-assets` bucket (images ≤512 KB, old files cleaned up) or set
  by URL. An empty logo falls back to the portal mark, an empty logo background
  keeps the tile transparent, and `my_organizations()` now returns `logo_url`/
  `logo_background` for the switcher and picker.
- `*_fix_current_organization_id.sql`: the single-membership fallback called
  `min(uuid)`, which Postgres has no aggregate for, so every header-less request
  (the `/` redirect and `/orgs`) errored and the picker looked empty.
  `listMyOrganizations` now logs RPC failures and falls back to reading
  `organizations` + `my_organization_by_slug()` so the picker keeps working
  before the migration is applied.
- The authenticated tree moved to `app/[org]/` with `/` → the default org
  (`kourosh-pars`), else the first active org, else `/orgs`; `proxy.ts` resolves
  the slug and stamps the tenant headers,
  `createClient()` forwards them, links/revalidation use `x-org-slug`, and the
  sidebar header uses a shadcn-style org switcher. `/orgs` lists memberships and
  hosts the create form. A bare `/{org}` lands on the org board
  (`/{org}/org`) when the caller has `org.board.view`; `?tab=…` links keep the
  lunch/services/config tabs.
- `*_forms_workflow.sql` + `/[org]/forms` and `/[org]/admin/forms` add the
  employee request workflow: built-in and custom (`form_types`) templates, a
  composer with a drawn signature pad and up to five attachments uploaded to
  the private `form-attachments` bucket via signed URLs, the two-step
  manager → routed-role workflow (approve/reject RPCs, no direct status
  writes), a timeline, and a dedicated A4 `/[org]/forms/[id]/print` route that
  prints answers, signatures and image attachments for PDF export. Snapshots of
  the template, requester/manager names and signatures keep old printouts
  stable. Capabilities: `forms.view`, `forms.approve`, `forms.review`,
  `forms.manage`; custom templates can override a built-in slug.
- `*_projects_core.sql` and `*_project_workflow_analytics.sql` implement
  roadmap Phase 1: projects with individual/team visibility, manager visibility
  over team projects, and CEO/admin/owner `projects.view = all`. Creators manage
  their own project; `projects.manage = all` covers the admin console cases.
  The Jira-style project board supports ordered project-specific columns,
  drag-and-drop, task editing, multi-person/team assignments, seven priorities
  and optional deadline times. Deadline countdown/reminder borders and
  per-user work timers appear on the board and `/[org]/tasks`. Completed work is
  included by default in «کارهای من», with undo, expandable details and a link
  back to its board. `project_task_events` and `project_task_time_entries`
  persist task/column/assignment/timer history for future analytics.
  «کارهای من» groups tasks by their project column names, including custom
  columns, and starting a timer closes the user's previous active session. The
  latest workflow migration must be applied to enable these additions; the app
  retains the original three-column/single-assignee fallback until then. The
  dashboard timer picker selects an active project and task, and
  `*_project_timer_summary.sql` provides an indexed, project-scoped total across
  every contributor, including running sessions.
- `20261203190000_project_collaboration.sql` adds project task comments,
  validated member mentions with unread in-app notifications, private
  attachments uploaded through signed URLs, and comment/attachment activity
  events. Task detail links open a Jira-style dialog while direct task URLs
  retain the full-page fallback. Project and My Jobs cards show expandable
  comment previews and unread activity badges; opening a task or its comment
  preview marks the activity as read.
  Apply it after `20261203170000_project_workflow_analytics.sql` to enable the
  database-backed collaboration features.
- `20261203200000_project_activity_analytics.sql` adds project/task description
  snapshots, efficient recent-comment previews and per-user unread activity
  tracking. `/[org]/analytics` provides daily, Saturday–Friday
  weekly and monthly reports, scoped to self/team/all through `projects.view`.
  Tracked intervals are clipped to the selected Tehran-time period; the
  print-only `/[org]/tasks/analytics/print` route uses the browser's print
  dialog to save A4 PDF reports, including detailed daily updates and timer
  entries. Apply it after `20261203190000_project_collaboration.sql`.
- `20261205120000_project_team_manager_visibility.sql` backfills
  `projects.view = team` grants for department (`team_manager`) subjects so a
  manager whose account role is still `employee` sees the team's projects and
  worklog. The analytics payload now carries the scoped `visiblePeople` roster
  and a `member` filter; `lib/projects/analytics.ts` groups the flat event/time
  feed into `ProjectActivityPerson` worklogs (completed tasks, per-task tracked
  seconds, intervals, totals) used by both the screen view and the print sheet.
- Navigation cleanup: analytics is now a first-class tab at `/[org]/analytics`
  (sidebar «تحلیل و روزنگار کارها» in گزارش‌ها) and the old
  `/[org]/tasks?view=analytics` URLs redirect to it. The lunch report and the
  day list merged into one tab at `/[org]/admin` with an in-page switch
  (`?view=daily`); `/[org]/admin/daily` redirects there and the CSV export route
  stays at `…/daily/export`.
- Daily analytics is an HR-ready work report: `loadHrDailyReport` +
  `buildHrDailyReport` produce, per person, the time spent per project and per
  task, the task's column/state at the end of that day (reconstructed from
  `project_task_events`), and the deadlines that passed while the task is still
  open («انجام نشد» + days late). Done tasks carry their start (first tracked
  session that day) and finish time; open tasks carry the spent time and the
  creation date. The raw activity feed (creation, deletion, assignment changes)
  is hidden in the daily view and its print sheet; weekly/monthly keep it. The
  person filter defaults to the current user; employees remain limited to
  themselves, while team/all-scope viewers can explicitly choose their
  authorized team or organization and narrow to one person. Printing preserves
  the same filters and server-side scope checks.
- Organization onboarding: after `create_organization()`, `/orgs` redirects to
  `/[org]/onboarding` — a skippable four-step wizard (company profile
  name/website/industry/description → module toggles → branding (tagline, logo
  upload/URL, tile colour) → teams + a shareable invite link). Answers are
  stored in `organizations.settings` (`website`, `industry`, `description`,
  `modules`, `onboarded_at`), and `lib/org/modules.ts` is the shared catalogue.
  `/[org]/admin/settings` now edits the same profile, has a «امکانات سازمان»
  checklist and links back to the wizard. Disabled modules disappear from the
  sidebar; `requireOrgModule()` redirects direct URLs to the org home, while
  capabilities/RLS remain the authorization layer.
- Organization settings are real settings: «تنظیمات عمومی» picks the landing
  page of `/{org}` (`settings.home`: org board vs employee tabs), and «منطقه
  خطر» soft-deletes the org. Deletion is **creator-only** and needs two
  confirmations (reveal the panel, then type the exact slug + tick the
  acknowledgement + confirm the browser dialog). `deleteOrganization` re-checks
  `org.manage = all`, compares `organizations.created_by` with the signed-in
  user, and calls the `archive_organization(uuid)` RPC from
  `20261206140000_organization_soft_delete.sql`; that migration also adds
  `archived_at`/`archived_by` and the `protect_organization_status` trigger, so
  even a crafted request from another owner cannot change the status. Archived
  orgs stay in the database (restorable by support) but every resolver ignores
  them, so the org and its data disappear for all members, the free-org quota is
  freed and the original slug becomes available again (`<slug>-del-<timestamp>`
  is kept for support).
- Invite links double as the sign-up path: `/[org]/admin/members` (and the
  onboarding wizard) issue links that open `/join/[token]`. A signed-in visitor
  accepts and becomes a member; a signed-out visitor gets a self-signup form
  (full name, username, email, password) because no account exists for them yet.
  `registerWithInvite` reads the invite row with the service role, validates
  revoked/expired/exhausted/org-status and the email binding, creates the auth
  user (`email_confirm`, role `employee`), clears `must_change_password`, signs
  the browser in and then calls `accept_organization_invite()` — the RPC still
  owns the final word and assigns the membership role from the invite. The proxy
  lets `/login` and `/join/*` load without a session, and the only
  `anon`-callable function is `preview_organization_invite_public()`, which
  returns just the org name, slug, role and whether an email is required.
- Organization creation *is* the onboarding: `/orgs/new` runs the questionnaire
  (company + slug → needed modules → branding) and only the last step calls
  `create_organization()`, then writes `settings` (industry, website,
  description, tagline, logo, colour, `modules`, `onboarded_at`). Teams and an
  invite link follow in the same wizard, and the org dashboard opens only after
  that. `/[org]/onboarding` stays as the re-run editor linked from settings.
- Staff codes are generated, never asked for: `lib/auth/employee-code.ts` makes
  an unused `st-xxxxxx` code, the admin create-user form pre-fills it, and both
  `users.manage` creation and invite self-signup fall back to a generated code.
  The code stays editable and still feeds the synthetic login address.
- Accounts, members/invites and the role matrix merged into one tab:
  `/[org]/admin/users?view=accounts|members|access` (single sidebar entry
  «کاربران و دسترسی»), with `/[org]/admin/members` and
  `/[org]/admin/permissions` kept as redirects. Each view keeps its own
  capability guard; team/person detail pages stay under `permissions/`.
- Pending in Phase 0: org-scoping the remaining service-role reads.

## Follow-ups

1. Optional: reservation history instead of hard deletes (audit trail).
2. Optional: phone OTP by configuring a provider in `supabase/config.toml`.
3. Optional: a real `.xlsx` export (the current CSV opens in Excel directly).
4. Optional: per-team lunch budgets.
