# Dashboard Expansion Plan — برنامه توسعه داشبورد

> Bilingual roadmap: English structure, Persian feature names. Edit this file
> freely — change priorities, move features between phases, or add new ones.
> The phases below are the build order the implementation will follow.

**Status:** draft for review · **Last updated:** 2026-11-30 (multi-organization + chat strategy)
**Legend:** P0 = must-have first · P1 = high value · P2 = later/nice-to-have
**Availability:** All teams = everyone gets it · Opt-in = enabled per team via a feature toggle · Dev teams = meant for technical teams (e.g. IT)
**Tenancy:** one deployment serves many organizations; every feature global scoped but the data is for (§2). «کوروش پارس» is org #1 and needs to be sectioned.

---

## 1. Purpose & guiding principles — هدف و اصول

The dashboard grows from an employee-services app into a **work management
hub**: Trello-like boards and tasks for every team, Jira-like extras for
technical teams that need them, GitHub activity monitoring, a call-center
track list with client call history, and analytics for managers and members.

Principles:

1. **Simple by default.** Every team gets an easy, Trello-like board and
   backlog. No one is forced into sprints or epics.
2. **Power features are opt-in per team.** A `team_features` table lets the
   owner enable Jira-like features (sprints, burndown, epics) only for teams
   like IT, while other teams keep the simple experience.
3. **One permission model.** All new modules reuse the existing layered access
   (roles / teams / team managers / person exceptions, plus data categories).
   New capabilities only — no parallel permission system.
4. **Ship in phases.** Each phase is independently usable and verifiable.
5. **Managers see their team, members see themselves.** Every report respects
   the existing `self | team | all` scopes.
6. **Departments are templates, not new engines.** Social media, filming,
   sales and internal work reuse the same building blocks (boards, cards,
   priorities, deadlines, points, labels, approvals, track lists).

---

## 2. Multi-organization foundation — چند سازمانی

> **Phase 0 — prerequisite for everything else in this file.** Today the
> database, RLS, roles and URLs all assume one company. Add tenancy first, as
> one migration set plus a route refactor; otherwise every later module has to
> be re-scoped twice.

### 2.1 How Slack, Jira and Notion model it — مدل‌های رایج

| Product                | Tenant unit                           | Who you are                       | Role lives on                                         | How you get in                        |
| ---------------------- | ------------------------------------- | --------------------------------- | ----------------------------------------------------- | ------------------------------------- |
| Slack                  | Workspace (`T…` id, `acme.slack.com`) | one account, many workspaces      | workspace membership (member / admin / owner; guests) | invite link or email invite → join    |
| Jira (Atlassian Cloud) | Site (`acme.atlassian.net`)           | one Atlassian account, many sites | site role + per-project permission scheme             | email / verified-domain invite → join |
| Notion                 | Workspace                             | one account, many workspaces      | workspace membership (owner / admin / member / guest) | link or email invite → join           |

What they have in common — and what this plan copies:

1. **Tenant row + membership join table.** The role is a property of the
   membership, not of the user. One person can be `manager` in one org and
   `employee` in another.
2. **Every tenant-owned row carries `organization_id`**, enforced by the
   database (RLS). Filtering in the UI is a convenience, never the control.
3. **The tenant is addressable in the URL** (Slack `T…`, Jira subdomain). That
   is what makes multiple tabs, deep links, logs and cache keys work.
4. **Invites are hashed, expiring, revocable tokens** with a role preset, bound
   to an email or an allowed domain, optionally admin-approved.
5. **A switcher, not a setting.** The org picker sits next to the user (sidebar
   header) and lists only _your_ memberships.
6. **Logo should be uploadable** Each org can upload their own logo for their
   organization for through the org setting they should be able to change the logo and the background color of the base section.

Isolation models:

| Model                                   | How                                       | Verdict for this app                                                                                                                                     |
| --------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared schema + `organization_id` + RLS | one Supabase project, policies per tenant | **Chosen.** Native Supabase model, cheapest, one migration set; needs a disciplined RLS test matrix                                                      |
| Schema per tenant                       | one Postgres schema per org               | rejected: PostgREST and generated types target `public`; migrations must fan out per schema                                                              |
| Project/database per tenant             | one Supabase project per org              | rejected for now: strongest isolation but N× ops, N× migrations, cross-org reporting becomes ETL. Revisit only if a customer demands physical separation |
| Subdomain per tenant                    | `acme.portal.example`                     | optional later; same DB work plus DNS/TLS. Path-based `/{org-slug}` is enough for v1                                                                     |

### 2.2 Decisions for this repo — تصمیم‌ها

1. **Unit = `organizations`** (Persian «سازمان»). Today's data becomes the org
   **«کوروش پارس»**, slug `kourosh-pars` (§2.8).
2. **Identity vs membership.** `profiles` stays the global identity row (the
   `auth.users` mirror: username, full name, avatar, phone). New
   `organization_members` owns everything tenant-specific: `role`,
   `department_id`, `employee_code`, `status`, `joined_at`, `invited_by`.
   `profiles.role`, `profiles.department_id` and `profiles.is_active` are
   deprecated after backfill (kept one release, then dropped).
   `must_change_password` stays global — it is an auth concern.
3. **Role is per membership and never in the JWT.** `app_metadata.role` stops
   being the source of truth; `getMyAccess(orgId)` resolves membership + grants
   in SQL (already cached per request). Side effect: role changes apply on the
   next request instead of the next token refresh — strictly better.
4. **Active org lives in the URL:** `/{org-slug}/...`; `/` redirects to the
   last-used org (cookie `active_org`) or `/orgs`. The cookie is a convenience,
   never an authorization input.
5. **Tenant context in SQL.** `current_organization_id()` reads the
   `x-organization-id` request header (set by the **server** Supabase client,
   never by the browser) and `is_org_member(id)` re-checks membership. RPCs also
   take `p_organization_id` explicitly (defence in depth). `proxy.ts` keeps doing
   auth-only work; the org layout validates membership and 404s.
6. **Capabilities stay a global catalogue; grants become per org.**
   `access_grants` and `access_categories` gain `organization_id`; resolvers
   resolve inside one org. New org-level capabilities are listed in §4.
7. **Per-org singletons.** `app_settings` (price/window), `digital_settings`,
   `weekly_menu` (`(organization_id, weekday)`), `menu_overrides`
   (`(organization_id, service_date)`) and `v2ray_quotas` become per org.
8. **Login stays global.** `username_key` stays globally unique, so
   `resolve_login_email()` and the `emp-<code>@domain` scheme keep working
   unchanged; `employee_code` becomes unique _per org_. If a customer later
   needs the same username in two orgs, move login to `/{org}/login` and make
   `(organization_id, username_key)` unique — not in Phase 0.
9. **Membership is the seat list.** A suspended membership loses that org and
   nothing else; other orgs are unaffected.
10. **Platform admins are separate from org roles.** Creating a new org requires
    `org.create` (off by default); it is not implied by `owner` of an existing
    org. This prevents one customer's owner from spinning up arbitrary tenants.

### 2.3 Schema sketch — طرح جدول‌ها

```sql
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  name text not null,
  status text not null default 'active'
    check (status in ('active', 'suspended', 'archived')),
  created_by uuid references auth.users (id) on delete set null,
  settings jsonb not null default '{}'::jsonb,  -- branding, locale, join domains
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'employee'
    check (role in ('employee', 'manager', 'ceo', 'admin', 'owner')),
  status text not null default 'active'
    check (status in ('invited', 'active', 'suspended')),
  department_id uuid references public.departments (id) on delete set null,
  employee_code text,
  joined_at timestamptz,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create unique index organization_members_code_key
  on public.organization_members (organization_id, employee_code)
  where employee_code is not null;

create table public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations (id) on delete cascade,
  token_hash text not null unique,           -- sha256 of the raw link token
  role text not null default 'employee'
    check (role in ('employee', 'manager', 'ceo', 'admin')),
  email text,                                -- optional binding
  employee_code text,                       -- optional binding to a person
  max_uses integer not null default 1 check (max_uses between 1 and 500),
  uses integer not null default 0,
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
```

Every tenant table gains
`organization_id uuid not null references organizations(id)` and its unique keys
become composite. Checklist (besides the three new tables above):
`departments`, `access_grants`, `access_categories`, `app_settings`,
`weekly_menu`, `menu_overrides`, `lunch_reservations`
(`(org, user_id, service_date)`), `lunch_guests`, `services` (`(org, slug)`),
`service_orders`, `digital_settings`, `v2ray_quotas`, `v2ray_configs`, plus
every table added by later phases. `access_capabilities` stays global — it is
the catalogue of what _can_ be granted.

### 2.4 RLS and tenant context — امنیت چند سازمانی

- New helpers: `current_organization_id()`, `is_org_member(uuid)`,
  `org_role(uuid)`, `org_capability_scope(uuid, text)`,
  `org_can_view_user(uuid, uuid, text)`.
- Every policy becomes `… and organization_id = current_organization_id()` plus
  the existing membership/capability check. `security definer` functions keep
  `set search_path = ''` and re-validate the org.
- The browser client (`lib/supabase/client.ts`) must be created per org with
  `global.headers['x-organization-id']` coming from validated props — the
  browser never chooses its own org.
- Service-role scripts bypass RLS: `provision-employees.mjs` gains `--org` and
  writes memberships explicitly.
- Cross-org escalation is impossible by construction: a grant row points at one
  org, so grants from org A can never widen org B.
- A non-member gets **404** for `/{org}/...` (do not confirm the org exists);
  `my_organizations()` returns only the caller's memberships.

### 2.5 Invite links — لینک دعوت

Flow: `/{org}/admin/members` (capability `org.members.invite`) → create invite
(role preset ≤ inviter's role, optional email/employee-code binding, expiry, max
uses) → copy `https://<host>/join/<raw-token>` → share out of band.

`/join/[token]` states:

| State                       | Behaviour                                                                    |
| --------------------------- | ---------------------------------------------------------------------------- |
| valid, signed out           | show org + role, then login; token survives the login round-trip             |
| valid, signed in            | «عضویت در سازمان» button → membership created                                |
| email / employee code bound | only that identity may accept, otherwise a clear 403                         |
| approval required           | membership becomes `status='invited'`; an admin approves in `/admin/members` |
| expired / revoked / used up | plain 410 page with a "request a new invite" hint                            |
| already a member            | idempotent success → redirect into the org                                   |

Raw token: 32 random bytes (base64url), stored only as SHA-256, single-use by
default, 7-day expiry, rate-limited accept endpoint, audit row on
create/accept/revoke. Org settings may list `auto_join_domains` (e.g. the
company mail domain) so colleagues skip the invite; off by default and per org.

### 2.6 Routes and navigation — مسیرها

| Today        | After Phase 0                                                             |
| ------------ | ------------------------------------------------------------------------- |
| `/` (tabs)   | `/{org}/` (tabs); `/` → last org or `/orgs`                               |
| `/directory` | `/{org}/directory`                                                        |
| `/admin/...` | `/{org}/admin/...`                                                        |
| `/login`     | `/login` (global; accepts `?next=/{org}/...`)                             |
| —            | `/orgs`, `/join/[token]`, `/{org}/admin/members`, `/{org}/admin/settings` |

Implementation: move the authenticated tree under `app/[org]/` — its layout
resolves org → membership → access and calls `notFound()` otherwise — while the
existing `(app)` shell and components stay as they are and receive `org` as a
prop. The sidebar header gains the org switcher (current name + chevron →
memberships, «سازمان جدید» when `org.create`, a dot when an invite is pending).

Paths later in this file are written **without** the `/{org}` prefix for
readability; every one of them is tenant-scoped.

### 2.7 App-layer changes — تغییرات اپلیکیشن

- `lib/auth/active-org.ts`: `getActiveOrg(slug)` (cached) → org + membership,
  `listMyOrganizations()`, `switchOrg()` server action (sets cookie, returns the
  target path), `requireOrgCapability(orgId, capability)`.
- `getMyAccess()` → `getMyAccess(orgId)`; every guard takes the org.
- `getCurrentProfile()` → merged identity + membership (`role`, `departmentId`,
  `status`).
- Every `lib/data/*` loader takes the org and filters by it; every action
  re-validates membership before writing.
- `revalidatePath()` calls include the `/{org}` segment.
- Sidebar/nav builders and breadcrumbs receive the org, so links stay inside it.

### 2.8 Migrating today's data to «کوروش پارس» — انتقال داده‌ها

One migration plus one verification script, in this order:

1. Create the org: `slug='kourosh-pars'`, `name='کوروش پارس'`.
2. Add nullable `organization_id` to every tenant table; backfill it.
3. Backfill `organization_members` from `profiles` — one row per profile with
   its current `role`, `department_id`, `employee_code`, `joined_at = created_at`,
   `status = case when is_active then 'active' else 'suspended' end`. The current
   `owner` becomes the org owner.
4. Move `departments` under the org; re-point `access_grants` and
   `access_categories`.
5. Recreate unique keys as composite (e.g. `lunch_reservations`,
   `services (organization_id, slug)`).
6. Set `organization_id` `not null`; add `(organization_id, …)` indexes.
7. Rewrite the resolvers to be org-aware: `current_app_role`, `capability_scope`,
   `category_scope`, `can_view_user`, `can_reserve`, `prepare_service_order`,
   `set_role_grants`, `set_subject_grants`.
8. Add the new RLS policies and drop the old ones in the same migration.
9. Verify: row counts unchanged; exactly one membership per profile; a second
   test org sees zero Kourosh Pars rows; the owner still resolves to `all`.

Keep the verification queries commented next to the migration so the deploy can
be checked before the app release.

### 2.9 Risks — ریسک‌ها

| Risk                                                | Mitigation                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| A missed policy leaks another org's rows            | RLS test matrix per table: member / other-org member / anonymous, run before release |
| A `security definer` function forgets the org check | resolvers derive or take `organization_id`; review checklist item                    |
| Header spoofing                                     | header is set server-side only; every policy re-checks `is_org_member`               |
| A stale JWT keeps an old role                       | role is no longer read from the JWT; only `sub` and email are                        |
| Unique-key collisions during backfill               | backfill before swapping keys; keep old keys until data passes                       |
| Service-role scripts write across orgs              | scripts require `--org` and assert membership afterwards                             |

### 2.10 Definition of done for Phase 0

- Two orgs exist locally; a user in both sees different data, roles and nav.
- No query or action works without an org; a non-member gets 404.
- `npm run lint` + `npm run build` pass, the RLS test matrix is documented in
  `supabase/README.md`, and `plan.md` records the migration.

---

## 3. Per-team feature toggles — فعال‌سازی امکانات برای هر تیم

Trello-like basics (projects, boards, cards, simple backlog) are on for every
team by default. Everything heavier is toggled per team. Feature toggles are
**per org and per team** — org A enabling `sprints` never affects org B.

Proposed design (built in Phase 6):

- Table `team_features(organization_id, team_id, feature_key, enabled)`,
  primary key `(organization_id, team_id, feature_key)` (`organization_id` is
  redundant with `team_id` but keeps RLS policies uniform).
- The owner console (`/admin/permissions/teams/[id]`) gets a «امکانات تیم»
  section listing all toggleable features with on/off switches.
- The UI hides disabled features completely (sidebar, project menu, card
  fields), so non-technical teams never see them.

Toggleable features:

| feature_key         | Feature — ویژگی                                                                                     | Phase |
| ------------------- | --------------------------------------------------------------------------------------------------- | ----- |
| `sprints`           | Sprint boards & planning — برد و برنامه‌ریزی اسپرینت                                                | 7     |
| `burndown`          | Burndown & velocity — نمودار پیشرفت اسپرینت                                                         | 7     |
| `epics`             | Epics & story hierarchy — اپیک و داستان‌ها                                                          | 8     |
| `story_points`      | Sprint points & velocity — امتیاز و سرعت اسپرینت (simple effort points exist for everyone, see A17) | 7     |
| `time_tracking`     | Time tracking — ثبت زمان                                                                            | 15    |
| `git`               | GitHub monitoring — مانیتورینگ گیت                                                                  | 9     |
| `call_center`       | Call center — مرکز تماس                                                                             | 12    |
| `analytics`         | Analytics dashboards — داشبوردهای تحلیل                                                             | 14    |
| `templates`         | Board/project templates — قالب‌ها                                                                   | 15    |
| `social`            | Social media module — سوشال مدیا                                                                    | 17    |
| `media`             | Filming & photoshoots — فیلم‌برداری و عکاسی                                                         | 18    |
| `internal_requests` | Internal requests & announcements — درخواست‌ها و اطلاعیه‌های داخلی                                  | 19    |
| `sales`             | Sales pipeline — فروش                                                                               | 20    |
| `chat`              | In-org chat — گفت‌وگوی داخلی                                                                        | 21    |
| `integrations`      | Messenger bots — اتصال پیام‌رسان‌ها                                                                 | 22    |

---

## 4. New capabilities — دسترسی‌های جدید

Added to `access_capabilities` and `lib/auth/scopes.ts` in the relevant phase.
All of them work with the existing grants (role / team / team-manager / person)
and scopes `none | self | team | all` unless noted.

| capability             | Label — عنوان                | Phase | Notes                                                                 |
| ---------------------- | ---------------------------- | ----- | --------------------------------------------------------------------- |
| `projects.view`        | مشاهده پروژه‌ها              | 1     | members see their projects                                            |
| `projects.manage`      | مدیریت پروژه‌ها              | 1     | create/archive, `none/all` only                                       |
| `tasks.view`           | مشاهده وظایف                 | 2     | boards and cards                                                      |
| `tasks.manage`         | مدیریت وظایف                 | 3     | move/edit/delete cards, `none/all` only                               |
| `sprints.manage`       | مدیریت اسپرینت               | 7     | dev teams, `none/all` only                                            |
| `clients.view`         | مشاهده مشتریان               | 12    | call-center CRM                                                       |
| `clients.manage`       | مدیریت مشتریان               | 12    | `none/all` only                                                       |
| `calls.view`           | مشاهده تماس‌ها               | 12    | per agent / team / all                                                |
| `calls.manage`         | ثبت و ویرایش تماس            | 12    | `none/all` only                                                       |
| `git.view`             | مشاهده فعالیت گیت            | 10    | commits/PRs of repos in scope                                         |
| `git.manage`           | اتصال مخازن گیت              | 9     | connect repos, manage tokens, `none/all`                              |
| `analytics.view`       | مشاهده تحلیل‌ها              | 14    | self / team / all                                                     |
| `content.view`         | مشاهده محتوای سوشال مدیا     | 17    | team content calendar                                                 |
| `content.manage`       | مدیریت و انتشار محتوا        | 17    | schedule/approve/publish, `none/all` only                             |
| `shoots.view`          | مشاهده پروژه‌های تصویربرداری | 18    | shoot requests and deliverables                                       |
| `shoots.manage`        | مدیریت شوت‌ها و تحویلی‌ها    | 18    | `none/all` only                                                       |
| `equipment.view`       | مشاهده تجهیزات               | 18    | availability                                                          |
| `equipment.manage`     | تحویل/بازگشت تجهیزات         | 18    | `none/all` only                                                       |
| `requests.view`        | مشاهده درخواست‌های داخلی     | 19    | own requests + team board                                             |
| `requests.manage`      | مدیریت درخواست‌های داخلی     | 19    | `none/all` only                                                       |
| `announcements.view`   | مشاهده اطلاعیه‌ها            | 19    |                                                                       |
| `announcements.manage` | انتشار اطلاعیه‌ها            | 19    | `none/all` only                                                       |
| `sales.view`           | مشاهده سرنخ‌ها و معاملات     | 20    | sales team by default                                                 |
| `sales.manage`         | مدیریت قیف فروش و اهداف      | 20    | `none/all` only                                                       |
| `org.manage`           | مدیریت سازمان                | 0     | name, slug, branding, join domains; `none/all` only, owner by default |
| `org.members.invite`   | دعوت اعضا                    | 0     | create/revoke invite links; role preset ≤ own role                    |
| `org.members.manage`   | مدیریت اعضا                  | 0     | approve, suspend, remove, set org role; `none/all` only               |
| `org.create`           | ساخت سازمان جدید             | 0     | **platform-level**, not implied by any org role; off by default       |
| `chat.view`            | مشاهده گفت‌وگو               | 21    | channels of your teams, `none/team/all`                               |
| `chat.manage`          | مدیریت کانال‌ها              | 21    | create/archive channels, `none/all` only                              |
| `integrations.manage`  | اتصال پیام‌رسان‌ها           | 22    | bot tokens, webhooks, outbox; `none/all` only                         |

> `org.create` and `org.manage` are the only capabilities evaluated **outside**
> an org (the `/orgs` picker and the create form). Everything else is resolved
> inside `current_organization_id()` like the existing capabilities.

---

## 5. Feature catalogue — فهرست امکانات

### A. Task & project management (Trello-like core) — مدیریت پروژه و وظایف

Default for **all teams**.

| #   | Feature — ویژگی                    | Description                                                                                                                 | Availability | Phase | Priority |
| --- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| A1  | Projects — پروژه‌ها                | Create a project with name, color, icon, description and members; archive instead of delete.                                | All teams    | 1     | P0       |
| A2  | Project members — اعضای پروژه      | Add individual members or a whole team to a project; member list visible to project viewers.                                | All teams    | 1     | P0       |
| A3  | Boards — بردها                     | One or more Kanban boards per project, each with custom columns.                                                            | All teams    | 2     | P0       |
| A4  | Columns — ستون‌ها                  | Add, rename, reorder and delete columns; optional WIP limit per column.                                                     | All teams    | 2     | P1       |
| A5  | Cards — کارت‌ها                    | Card basics: title, markdown description, assignee(s). Priority, deadlines, points and labels are A15–A18.                  | All teams    | 3     | P0       |
| A6  | Checklists — چک‌لیست               | Checkable subtask list on a card with progress bar.                                                                         | All teams    | 3     | P1       |
| A7  | Drag & drop — جابه‌جایی            | Move cards between columns with dnd-kit (already in the project); every move is logged.                                     | All teams    | 2     | P0       |
| A8  | Comments — نظرات                   | Comment threads on cards, @mentions of team members.                                                                        | All teams    | 4     | P1       |
| A9  | Attachments — پیوست‌ها             | File upload per card via Supabase Storage with size limit.                                                                  | All teams    | 4     | P1       |
| A10 | Activity history — تاریخچه فعالیت  | Per-card change log: who moved/edited/assigned it and when.                                                                 | All teams    | 4     | P1       |
| A11 | Simple backlog — بک‌لاگ ساده       | Every project has a backlog board/column; triage and rank cards by dragging.                                                | All teams    | 5     | P0       |
| A12 | Search & filters — جستجو و فیلتر   | Search across projects; filter by assignee, label, priority, due date.                                                      | All teams    | 5     | P1       |
| A13 | Recurring cards — وظایف تکرارشونده | Daily/weekly checklists (e.g. kitchen duty, backups) that re-open automatically.                                            | All teams    | 15    | P2       |
| A14 | My tasks view — وظایف من           | A personal «وظایف من» page across all projects for every user, sorted by deadline and priority.                             | All teams    | 3     | P0       |
| A15 | Priority system — سیستم اولویت     | Priority levels (کم، معمولی، زیاد، فوری) with colored badges; sort and filter by priority; high-priority cards highlighted. | All teams    | 3     | P0       |
| A16 | Deadlines — مهلت‌ها                | Due date (and optional time) per card; overdue and due-today indicators, deadline sorting, «امروز» / «عقب‌افتاده» chips.    | All teams    | 3     | P0       |
| A17 | Effort points — امتیاز وظیفه       | Simple effort estimate on every card (1/2/3/5/8), summed per member and column; feeds workload analytics later.             | All teams    | 3     | P1       |
| A18 | Labels — برچسب‌ها                  | Colored labels defined per project, applied to cards, filterable and searchable.                                            | All teams    | 3     | P1       |

### B. Jira-like extras for technical teams — امکانات پیشرفته برای تیم‌های فنی

**Opt-in per team** via feature toggles.

| #   | Feature — ویژگی                                  | Description                                                                                    | Availability | Phase | Priority |
| --- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| B1  | Team feature toggles — فعال‌سازی امکانات تیم     | The `team_features` table and its owner-console section.                                       | Foundation   | 6     | P0       |
| B2  | Sprint boards — برد اسپرینت                      | Create a sprint with start/end dates and a goal; a sprint board is generated from the backlog. | Opt-in       | 7     | P0       |
| B3  | Sprint planning — برنامه‌ریزی اسپرینت            | Move backlog cards into a sprint, estimate story points, see total.                            | Opt-in       | 7     | P1       |
| B4  | Burndown & velocity — نمودار پیشرفت              | Burndown chart per sprint; velocity = completed points per sprint.                             | Opt-in       | 7     | P1       |
| B5  | Sprint points & velocity — امتیاز و سرعت اسپرینت | Use the A17 effort points in sprint planning and velocity charts (dev teams).                  | Opt-in       | 7     | P2       |
| B6  | Epics — اپیک‌ها                                  | Epic → stories/cards hierarchy with an epic progress bar.                                      | Opt-in       | 8     | P2       |
| B7  | Subtasks — زیروظایف                              | Structured subtasks with assignee and status, beyond checklists.                               | Opt-in       | 8     | P1       |
| B8  | Release notes — یادداشت انتشار                   | Auto-generated release notes from cards done in a sprint.                                      | Opt-in       | 8     | P2       |

### C. GitHub monitoring — مانیتورینگ گیت‌هاب

**Opt-in per team**, repos are selected per project/team.

| #   | Feature — ویژگی                        | Description                                                                                                      | Availability | Phase | Priority |
| --- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| C1  | Repository connection — اتصال مخازن    | Connect GitHub orgs/repos with a fine-grained PAT or GitHub App (server-side only); pick repos per team/project. | Opt-in       | 9     | P0       |
| C2  | Commit feed — فید کامیت‌ها             | Ingest commits (webhooks preferred, polling fallback); list per repo and per member with diff summary.           | Opt-in       | 10    | P0       |
| C3  | PR monitoring — پول‌ریکوئست‌ها         | Open/merged/closed PRs, review requests and review latency per repo.                                             | Opt-in       | 10    | P0       |
| C4  | Member git activity — فعالیت گیت اعضا  | Commits and PRs per member shown in their profile, team activity page and analytics.                             | Opt-in       | 10    | P0       |
| C5  | Task ↔ PR linking — اتصال وظیفه و PR   | Auto-link from branch names / task keys, manual linking; merging a linked PR moves the card to done.             | Opt-in       | 11    | P1       |
| C6  | GitHub issues sync — همگام‌سازی ایشوها | Map GitHub issues to cards (one-way import first, two-way optional).                                             | Opt-in       | 11    | P2       |
| C7  | Repo health — سلامت مخزن               | Open-PR age, failing checks badge on the repo card.                                                              | Opt-in       | 11    | P2       |

### D. Call center — مرکز تماس و پیگیری مشتریان

**Opt-in per team** (designed so several teams can each run their own call
lists without seeing each other's clients).

| #   | Feature — ویژگی                          | Description                                                                                                                 | Availability | Phase | Priority |
| --- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| D1  | Clients — مشتریان                        | Light CRM separate from the employee directory: name, company, phone(s), email, tags, source.                               | Opt-in       | 12    | P0       |
| D2  | Manual call log — ثبت تماس دستی          | Agent logs a call: client, direction (in/out), time, duration, result and free-text description.                            | Opt-in       | 12    | P0       |
| D3  | Call results — نتایج تماس                | Configurable outcomes (answered, callback, no answer, busy, converted, complaint…) per team.                                | Opt-in       | 12    | P0       |
| D4  | Track lists — لیست پیگیری                | Client call queue with assignee, due date, priority and status; the "list of clients to call today".                        | Opt-in       | 12    | P0       |
| D5  | Client call history — تاریخچه تماس مشتری | Full timeline per client: every call with result and description.                                                           | Opt-in       | 12    | P0       |
| D6  | Follow-ups — پیگیری بعدی                 | Set the next-call date on a client; upcoming follow-ups dashboard with reminders.                                           | Opt-in       | 12    | P1       |
| D7  | CDR import — ورود خودکار تماس            | Import call records from a PBX (3CX/Asterisk CDR…), match numbers to clients automatically, agents enrich the result later. | Opt-in       | 13    | P1       |
| D8  | Call KPIs — شاخص‌های تماس                | Calls per agent/client, outcome distribution, conversion, call-back rate.                                                   | Opt-in       | 14    | P1       |

### E. Analytics & reports — تحلیل و گزارش مدیران و کاربران

Available to everyone with `analytics.view`; scopes keep members at `self` and
managers at `team`.

| #   | Feature — ویژگی                 | Description                                                                                         | Availability | Phase | Priority |
| --- | ------------------------------- | --------------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| E1  | Member activity — فعالیت اعضا   | Combined timeline of card moves, comments, commits, PRs and calls per member, with a daily heatmap. | All teams    | 14    | P0       |
| E2  | Project progress — پیشرفت پروژه | Throughput, cycle time, lead time, aging blockers per board.                                        | All teams    | 14    | P0       |
| E3  | Team workload — حجم کار تیم     | Cards per member, overdue count, due-this-week list; helps managers balance work.                   | All teams    | 14    | P1       |
| E4  | Call KPIs — شاخص‌های تماس       | Calls/day per agent, outcomes, conversion and call-back rate (from D).                              | Opt-in       | 14    | P1       |
| E5  | Git KPIs — شاخص‌های گیت         | Commits/week, PR throughput, review latency per member and repo (from C).                           | Opt-in       | 14    | P1       |
| E6  | Manager reports — گزارش مدیران  | Team dashboards with the metrics above; CSV export.                                                 | All teams    | 14    | P0       |
| E7  | Personal analytics — تحلیل فردی | Every user sees their own stats; managers see their team's.                                         | All teams    | 14    | P2       |

### F. Cross-cutting — زیرساخت مشترک

| #   | Feature — ویژگی             | Description                                                 | Phase | Priority |
| --- | --------------------------- | ----------------------------------------------------------- | ----- | -------- |
| F1  | Notifications — اعلان‌ها    | In-app feed: mentions, assignments, due dates, PR reviews.  | 15    | P1       |
| F2  | Audit log — تاریخچه مدیریتی | Who changed permissions, toggles, projects and clients.     | 15    | P2       |
| F3  | Storage — فضای پیوست        | Supabase Storage bucket for card attachments with quotas.   | 4     | P1       |
| F4  | Templates — قالب‌ها         | Board and project templates (e.g. «تیم فروش», «IT sprint»). | 15    | P2       |

### G. Social media — سوشال مدیا

**Opt-in per team** (marketing/media teams). Reuses cards, deadlines, labels
and approvals.

| #   | Feature — ویژگی                                  | Description                                                                                    | Availability | Phase | Priority |
| --- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| G1  | Content calendar — تقویم محتوا                   | Weekly/monthly calendar per platform and brand; drag planned posts onto dates.                 | Opt-in       | 17    | P0       |
| G2  | Platform accounts — حساب‌ها و پلتفرم‌ها          | Register Instagram, Telegram, YouTube, LinkedIn, X accounts per brand with handles and owners. | Opt-in       | 17    | P0       |
| G3  | Post queue & statuses — صف انتشار                | Draft → pending approval → scheduled → published → failed, with times and notes.               | Opt-in       | 17    | P0       |
| G4  | Approval workflow — گردش تایید محتوا             | Manager approves posts before scheduling (uses K2).                                            | Opt-in       | 17    | P0       |
| G5  | Campaigns — کمپین‌ها                             | Group posts into campaigns with goals and deadlines.                                           | Opt-in       | 17    | P1       |
| G6  | Caption & hashtag library — کتابخانه کپشن و هشتگ | Reusable captions/hashtags per brand.                                                          | Opt-in       | 17    | P1       |
| G7  | Post analytics — آمار پست‌ها                     | Manual engagement entry first (views/likes/comments), API connectors later.                    | Opt-in       | 17    | P2       |

### H. Filming & photoshoots — فیلم‌برداری و عکاسی

**Opt-in per team** (media team). Other teams consume it through shoot
requests.

| #   | Feature — ویژگی                          | Description                                                                                        | Availability | Phase | Priority |
| --- | ---------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| H1  | Shoot requests — درخواست‌های تصویربرداری | Other teams request a shoot (subject, date, location, deadline, priority); media manager approves. | Opt-in       | 18    | P0       |
| H2  | Shoot calendar — تقویم شوت‌ها            | Book shoots per day with crew and location; prevent overlaps.                                      | Opt-in       | 18    | P0       |
| H3  | Equipment inventory — انبار تجهیزات      | Cameras, lenses, lights, drones with availability; checkout/return and maintenance.                | Opt-in       | 18    | P0       |
| H4  | Deliverables — تحویلی‌ها                 | Edited photos/videos per shoot with deadlines, versions and delivery status.                       | Opt-in       | 18    | P0       |
| H5  | Editing pipeline — مراحل تدوین           | Kanban per deliverable: raw → editing → review → delivered.                                        | Opt-in       | 18    | P0       |
| H6  | Media library — آرشیو رسانه              | Supabase Storage per project with tags and search; reused by social media.                         | Opt-in       | 18    | P1       |

### I. Internal company work — کارهای داخلی شرکت

Default for **all teams**: every employee can file requests and read
announcements; the responsible team manages the boards.

| #   | Feature — ویژگی                              | Description                                                                                                       | Availability | Phase | Priority |
| --- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| I1  | Service requests — درخواست‌های خدمات         | Any employee files a request (printer, supplies, cleaning, maintenance) → routed to the responsible team's board. | All teams    | 19    | P0       |
| I2  | Maintenance & facilities — تعمیرات و تاسیسات | Maintenance tickets with priority/deadlines for the facility team.                                                | All teams    | 19    | P1       |
| I3  | Supplies & inventory — ملزومات اداری         | Request items, stock levels, purchase approval.                                                                   | All teams    | 19    | P1       |
| I4  | Announcements — اطلاعیه‌ها                   | Company notices with read receipts (who read what).                                                               | All teams    | 19    | P1       |
| I5  | Event coordination — هماهنگی مناسبت‌ها       | Company events as checklist cards with budget and owners.                                                         | All teams    | 19    | P2       |
| I6  | Generic approvals — تاییدات داخلی            | Approve/reject flows for purchases and internal asks (uses K2).                                                   | All teams    | 19    | P2       |

### J. Sales — فروش

**Opt-in per team** (sales). Builds directly on the call-center clients (D).

| #   | Feature — ویژگی                       | Description                                                         | Availability | Phase | Priority |
| --- | ------------------------------------- | ------------------------------------------------------------------- | ------------ | ----- | -------- |
| J1  | Leads & pipeline — سرنخ‌ها و قیف فروش | Kanban stages: new → contacted → proposal → negotiation → won/lost. | Opt-in       | 20    | P0       |
| J2  | Deals — معاملات                       | Value, expected close date, probability; pipeline total per stage.  | Opt-in       | 20    | P0       |
| J3  | Client link — اتصال به مشتریان        | Deals link to call-center clients; history visible on both sides.   | Opt-in       | 20    | P0       |
| J4  | Product catalog — محصولات             | Products/services with prices referenced by deals.                  | Opt-in       | 20    | P1       |
| J5  | Targets & quotas — اهداف فروش         | Per-member monthly targets with progress bars.                      | Opt-in       | 20    | P1       |
| J6  | Sales follow-ups — پیگیری فروش        | Deal follow-ups reuse call-center track lists (D4/D6).              | Opt-in       | 20    | P1       |
| J7  | Sales KPIs — شاخص‌های فروش            | Pipeline value, win rate, conversion, revenue per member.           | Opt-in       | 20    | P1       |

### K. Cross-module enablers — زیرساخت مشترک ماژول‌ها

Default for **all teams**; these make G–J fast to build.

| #   | Feature — ویژگی                    | Description                                                                                      | Availability | Phase | Priority |
| --- | ---------------------------------- | ------------------------------------------------------------------------------------------------ | ------------ | ----- | -------- |
| K1  | Custom fields — فیلدهای سفارشی     | Boards can define team-specific fields (budget, location, platform, engagement…) shown on cards. | All teams    | 16    | P1       |
| K2  | Approval workflows — گردش تایید    | Reusable approve/reject steps used by social, media and internal requests; history kept.         | All teams    | 16    | P0       |
| K3  | Department templates — قالب هر بخش | One-click setup per team: sales pipeline, media calendar + equipment, social calendar…           | All teams    | 16    | P0       |
| K4  | Team workspace — فضای کاری تیم     | Each team sees its enabled modules in one workspace page.                                        | All teams    | 16    | P1       |

### L. In-organization chat — گفت‌وگوی داخلی

**Opt-in per team** (`chat` toggle); always scoped to one organization. Strategy
and the build-vs-messenger decision are in §7.

| #   | Feature — ویژگی                      | Description                                                                                     | Availability | Phase | Priority |
| --- | ------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| L1  | Team channels — کانال تیم            | One default channel per team plus optional custom channels; membership follows team membership. | Opt-in       | 21    | P0       |
| L2  | Announcement channel — کانال اطلاعیه | Read-only broadcast channel for the whole org; posts require `chat.manage`.                     | Opt-in       | 21    | P0       |
| L3  | Direct messages — پیام خصوصی         | 1:1 DMs between members of the same org only.                                                   | Opt-in       | 21    | P1       |
| L4  | Threads & mentions — رشته و منشن     | Reply threads and @mentions that create notifications (F1).                                     | Opt-in       | 21    | P0       |
| L5  | Read state — وضعیت خواندن            | `last_read_at` per channel, unread badges in the sidebar.                                       | Opt-in       | 21    | P1       |
| L6  | Attachments — پیوست                  | Files in Supabase Storage under `org/{org_id}/chat/...` with a per-org quota.                   | Opt-in       | 21    | P1       |
| L7  | Search — جستجوی پیام                 | Per-org full-text search (`tsvector`, Persian config) limited to channels you can read.         | Opt-in       | 21    | P1       |
| L8  | Retention & export — نگهداری و خروجی | Per-org retention policy and admin export for compliance.                                       | Opt-in       | 21    | P2       |

### M. Messenger integrations & bots — پیام‌رسان‌ها و بات‌ها

**Opt-in per team** (`integrations` toggle). Bots are adapters around the
in-app message store, never a second source of truth (see §7).

| #   | Feature — ویژگی                        | Description                                                                                    | Availability | Phase | Priority |
| --- | -------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------ | ----- | -------- |
| M1  | Telegram bot — بات تلگرام              | Connect a bot token per org, map a chat/topic to a channel, mirror notifications both ways.    | Opt-in       | 22    | P0       |
| M2  | WhatsApp Cloud API — واتس‌اپ           | Client-facing messaging for the call center; template messages and the 24-hour session window. | Opt-in       | 22    | P1       |
| M3  | Inbound webhook — دریافت پیام          | One signed webhook route per provider; store the raw event first, then fan out.                | Opt-in       | 22    | P0       |
| M4  | Outbox & retries — صف ارسال            | Durable `message_outbox` with retry/backoff; nothing is fire-and-forget from a server action.  | Opt-in       | 22    | P0       |
| M5  | SMS fallback — پیامک                   | Iranian providers (Kavenegar/SMS.ir) for invites and critical alerts.                          | Opt-in       | 22    | P1       |
| M6  | Local messengers — پیام‌رسان‌های داخلی | Bale / Eitaa / Rubika adapters behind the same interface.                                      | Opt-in       | 22    | P2       |
| M7  | Identity mapping — نگاشت هویت          | Link external user ids (phone, telegram id) to `organization_members`.                         | Opt-in       | 22    | P1       |

---

## 6. Phases — فازها

Each phase is independently shippable. Suggested migration names are examples;
the real files follow the `YYYYMMDDHHMMSS_name.sql` convention.

> **Phase 0 is a prerequisite for every phase below.** Phases 1–20 assume the
> org context already exists; none of them may add a table without
> `organization_id`.

### Phase 0 — Multi-organization foundation — پایه چند سازمانی

- **Goal:** one deployment serves many organizations; «کوروش پارس» is org #1.
- **Features:** §2 in full.
- **Deliverables:** `organizations`, `organization_members`,
  `organization_invites`; `organization_id` on every tenant table with
  `(organization_id, …)` keys and indexes; org-aware resolvers and RLS;
  `lib/auth/active-org.ts`; `app/[org]/` route tree; `/orgs` picker and
  `/join/[token]`; org switcher in the sidebar header; `/{org}/admin/members`
  and `/{org}/admin/settings`; data backfill for «کوروش پارس»;
  `provision-employees.mjs --org`.
- **Capabilities:** `org.manage`, `org.members.invite`, `org.members.manage`,
  `org.create`.
- **Depends on:** the existing layered access (done).
- **Verify:** two local orgs; a member of both switches from the sidebar and
  sees different data; a non-member gets 404; a Kourosh Pars owner still sees
  exactly the rows that existed before the migration; every table in the RLS
  matrix blocks the other org.

### Phase 1 — Projects foundation — پایه پروژه‌ها

- **Status:** ✅ delivered; extended task workflow is implemented in code and
  requires the workflow and project timer summary migrations to be applied.
- **Goal:** projects exist and members can see them.
- **Features:** A1, A2 (+ shipped workflow/card foundations).
- **Deliverables:** migrations `projects_core.sql` and
  `project_workflow_analytics.sql` and `project_timer_summary.sql`
  (`projects`, `project_members`,
  `project_tasks`, `project_columns`, `project_task_members`,
  `project_task_events`, `project_task_time_entries`, RLS and RPCs);
  `lib/data/projects.ts`; `/[org]/projects` filterable dashboard;
  `/[org]/projects/new`; `/[org]/projects/[id]` single-header Kanban board with
  collapsible members/progress/settings; `/[org]/tasks` cross-project
  «کارهای من»; dashboard project/task timer picker with project totals across
  all contributors; sidebar section «کار و پروژه‌ها».
- **Capabilities:** `projects.view` (`self/team/all`), `projects.manage`
  (`none/all`). Employees default to `self`, managers to `team`, CEO/admin to
  `all`; creators always manage their own project.
- **Visibility:** `project_members` rows are either one individual
  (`user_id`) or one whole team (`department_id`), and can be combined.
  Managers with `team` scope see projects involving their managed/own teams;
  CEO/admin/owner see every project.
- **Tasks:** project visibility is inherited. Project viewers can create, edit,
  assign multiple people and teams, set one of seven priorities, and add an
  optional deadline time. The board supports drag-and-drop, per-column quick
  add, custom ordered columns, and filters. Deadline countdown/reminder borders
  and per-user work timers are available on the board and «کارهای من». Completed
  tasks appear by default in the personal view, with an undo control, expandable
  details and a direct link back to the task. `project_task_events` and
  `project_task_time_entries` preserve assignment/status/priority/deadline/
  column/timer history for future analytics. The task status remains
  todo/doing/done for consistent open/completed reporting. «کارهای من» groups
  tasks under their project column names, including custom columns. Starting a
  new timer atomically stops the user's previous timer in the organization. The
  main project dashboard can start/stop a timer for a selected open task and
  shows an indexed, organization-scoped total across all contributors.
- **Remaining:** independent multi-board workspaces and WIP limits remain Phase
  2; labels and checklists remain Phase 3.
- **Depends on:** layered access (done) and Phase 0 (multi-organization).
- **Verify:** owner creates a project, adds one team and two individuals; a
  direct member sees only their projects; a team member sees the team-granted
  project; a manager sees a project their team member is in; a manager from
  another team does not; CEO sees all; assign a task to a person and team,
  add/reorder/delete a custom column, record and stop a work timer, undo a
  completed task, confirm the event/time rows are written, and compare the
  dashboard's project total with sessions from multiple contributors; RLS
  blocks reading other organizations' projects and tasks.

### Phase 2 — Boards & columns — بردها و ستون‌ها

- **Status:** project-level custom columns and ordering shipped; independent
  multi-board workspaces and WIP limits are still pending.
- **Goal:** Kanban boards with drag & drop columns.
- **Features:** A3, A4, A7.
- **Deliverables:** `boards_columns.sql` (`boards`, `board_columns`,
  policies); board page with dnd-kit column reordering.
- **Capabilities:** `tasks.view`.
- **Depends on:** Phase 1.
- **Verify:** create a board with columns, reorder persists, WIP limit shown.

### Phase 3 — Cards core — هسته کارت‌ها

- **Goal:** richer tasks with labels, checklists and estimates.
- **Features:** A5, A6, A14, A15, A16, A17, A18.
- **Deliverables:** `cards.sql` (`cards`, `card_assignees`, `card_labels`,
  `card_checklists`, points columns, policies); extend the current task editor
  with points, labels and checklists.
- **Capabilities:** `tasks.manage`.
- **Depends on:** Phase 2.
- **Verify:** create/move/assign a card with priority, deadline, points and
  labels; overdue badge appears after the due time; personal list updates;
  RLS: a member cannot move a card in a project they are not in.

### Phase 4 — Comments, attachments, activity — نظرات، پیوست‌ها، تاریخچه

- **Status:** collaboration is implemented; apply
  `20261203200000_project_activity_analytics.sql` after the collaboration
  migration to enable reporting and unread task-card activity in a database.
- **Goal:** collaboration on existing project tasks.
- **Features:** A8, A9, A10, F3.
- **Deliverables:** `20261203190000_project_collaboration.sql` (task comments, validated
  project-member mentions, unread in-app notifications, private task
  attachments and activity events); signed uploads/downloads; task detail page
  at `/[org]/projects/[id]/tasks/[taskId]` as a Jira-style single conversation
  stream (comments, attachment cards and the activity report inline, pinned
  composer with attachments and mentions, details sidebar) instead of tabs;
  in-app links open it as a dialog while direct URLs retain the
  full-page fallback. Cards show expandable comment previews and a per-user
  unread activity marker. The «تحلیل کارها» tab at `/[org]/analytics`
  provides daily, weekly and monthly activity, scoped to self/team/all, with
  Tehran-time timer overlaps and browser print-to-PDF reports. The analytics
  migration records project/task description snapshots, comment previews and
  per-user read markers. The mention inbox remains on `/[org]/tasks`.
- **Capabilities:** none new.
- **Depends on:** Phase 1 project/task foundations and its workflow analytics
  migration and the Phase 4 collaboration migration; Phase 3 card enhancements
  are not required.
- **Verify:** only project members can be mentioned; unread mentions are
  visible and can be marked read; permitted files upload/download through
  signed URLs; task moves, comments and attachment changes appear in activity;
  comment previews expand on cards, unread badges clear when opened, task links
  open a dialog and direct links still load; report filters and PDF output
  include the selected period's detailed descriptions, updates and timed work.
  Run lint, type-check and production build. Apply the collaboration migration
  after workflow analytics and activity analytics after collaboration.

### Phase 5 — Simple backlog & search — بک‌لاگ ساده و جستجو

- **Goal:** every team can triage work without touching sprints.
- **Features:** A11, A12.
- **Deliverables:** default backlog column per board; global search page;
  filters by assignee/label/priority/due.
- **Capabilities:** none new.
- **Depends on:** Phase 3.
- **Verify:** drag cards from backlog into a working column; search finds a
  card by title and label.

### Phase 6 — Team feature toggles — فعال‌سازی امکانات تیم

- **Goal:** teams choose how much complexity they want.
- **Features:** B1.
- **Deliverables:** `team_features.sql`; owner-console section in
  `/admin/permissions/teams/[id]`; a shared `hasTeamFeature(teamId, key)`
  helper used by later phases.
- **Capabilities:** none new (owner-only writes).
- **Depends on:** Phase 5.
- **Verify:** enable `sprints` for IT; IT members see sprint UI, sales does not.

### Phase 7 — Sprints & burndown — اسپرینت و نمودار پیشرفت

- **Goal:** Scrum for teams that want it.
- **Features:** B2, B3, B4, B5.
- **Deliverables:** `sprints.sql` (`sprints`, `sprint_cards`); sprint board,
  planning view, burndown chart (recharts already installed).
- **Capabilities:** `sprints.manage`.
- **Depends on:** Phase 6.
- **Verify:** start a sprint, move cards, burndown updates; velocity per sprint.

### Phase 8 — Epics & subtasks — اپیک‌ها و زیروظایف

- **Goal:** hierarchy for large pieces of work.
- **Features:** B6, B7, B8.
- **Deliverables:** `epics.sql` (`epics`, `card_parent_id`, epic progress);
  release-notes generator.
- **Capabilities:** none new.
- **Depends on:** Phase 7.
- **Verify:** epic progress reflects child card status; release notes list
  done cards of a sprint.

### Phase 9 — GitHub connection — اتصال گیت‌هاب

- **Goal:** connect repositories safely.
- **Features:** C1.
- **Deliverables:** `github_repos.sql` (`github_connections`,
  `github_repos`); settings page for org/PAT (service-role encrypted at rest),
  repo picker per team/project; webhook receiver route with a shared secret.
- **Capabilities:** `git.manage`.
- **Depends on:** Phase 6.
- **Verify:** connect a repo, webhook ping accepted, repo appears for the team.

### Phase 10 — Commits & PR monitoring — کامیت‌ها و پول‌ریکوئست‌ها

- **Goal:** member git activity is visible in the dashboard.
- **Features:** C2, C3, C4.
- **Deliverables:** `github_events.sql` (`github_commits`,
  `github_pull_requests`, `github_reviews`); per-repo and per-member pages;
  entries in the team activity feed.
- **Capabilities:** `git.view`.
- **Depends on:** Phase 9.
- **Verify:** a push appears within seconds (webhook) or on poll; commits
  attributed to the right member by email.

### Phase 11 — Task ↔ PR linking & issues — اتصال وظیفه و ایشوها

- **Goal:** code work and task work become one timeline.
- **Features:** C5, C6, C7.
- **Deliverables:** `github_links.sql` (`card_github_links`); branch-name
  parsing (e.g. `TASK-42`), manual link UI, merge→done automation; issue
  import (one-way) with mapping rules.
- **Capabilities:** none new.
- **Depends on:** Phase 10.
- **Verify:** branch `TASK-42/fix` auto-links; merging its PR moves the card;
  imported issue becomes a card in the chosen project.

### Phase 12 — Call center: clients & manual calls — مرکز تماس

- **Goal:** track clients, calls and follow-ups by hand.
- **Features:** D1–D6.
- **Deliverables:** `call_center.sql` (`clients`, `calls`, `call_track_lists`,
  `call_results` settings); «مرکز تماس» section: client list, client page with
  history, today's track list, call log form.
- **Capabilities:** `clients.view/manage`, `calls.view/manage`.
- **Depends on:** Phase 6.
- **Verify:** log a call with result and description; it appears on the
  client's history and the agent's list; teams cannot see each other's clients.

### Phase 13 — PBX/CDR import — ورود خودکار تماس از سانترال

- **Goal:** calls arrive automatically and agents only enrich them.
- **Features:** D7.
- **Deliverables:** `call_imports.sql`; a CDR ingester with a provider adapter
  (3CX/Asterisk first), number→client matching, unmatched-call inbox.
- **Capabilities:** none new.
- **Depends on:** Phase 12 (and the PBX provider decision, see §8).
- **Verify:** a test CDR file produces calls matched to clients; unmatched
  numbers land in the inbox for assignment.

### Phase 14 — Analytics suite — داشبورد تحلیل

- **Goal:** managers and members understand the work.
- **Features:** E1–E7, D8, C-KPIs.
- **Deliverables:** build on the task event and time-entry history introduced
  by `project_workflow_analytics.sql`; add `analytics_views.sql` (or
  PostgREST-safe views);
  `/analytics` with member activity, project progress, workload, call KPIs and
  git KPIs; CSV export.
- **Capabilities:** `analytics.view`.
- **Depends on:** Phases 3, 10, 12 (panels render only for enabled modules).
- **Verify:** a manager sees only team-scoped numbers; owner sees all; export
  opens in Excel.

### Phase 15 — Notifications, templates & polish — اعلان‌ها و تکمیل

- **Goal:** day-to-day usability.
- **Features:** F1, F2, F4, A13.
- **Deliverables:** `notifications.sql` (`notifications`, in-app feed bell);
  audit-log table; board templates; recurring cards.
- **Capabilities:** none new.
- **Depends on:** Phase 4 (attachments/storage), Phase 5.
- **Verify:** mention triggers a notification; audit log records a permission
  change; a template creates a board with default columns.

### Phase 16 — Cross-module enablers — زیرساخت مشترک ماژول‌ها

- **Goal:** every department module is assembled from the same building blocks.
- **Features:** K1, K2, K3, K4.
- **Deliverables:** `module_framework.sql` (`board_fields`, `approval_steps`,
  `approvals`, `team_workspaces`); reusable approval component; team workspace
  page; department setup wizard.
- **Capabilities:** none new (uses existing grants).
- **Depends on:** Phases 3, 5, 6.
- **Verify:** add a custom field to a board; run a two-step approval; create a
  team workspace from a department template.

### Phase 17 — Social media — سوشال مدیا

- **Goal:** plan, approve and track posts.
- **Features:** G1–G7.
- **Deliverables:** `social_media.sql` (`social_accounts`, `social_posts`,
  `social_campaigns`); content calendar; approval actions; manual engagement
  fields per post.
- **Capabilities:** `content.view`, `content.manage`.
- **Depends on:** Phase 16 (approvals/custom fields), Phase 6.
- **Verify:** plan a post, manager approves, status changes are logged;
  calendar drag works; engagement numbers saved per post.

### Phase 18 — Filming & photoshoots — فیلم‌برداری و عکاسی

- **Goal:** from shoot request to delivered files.
- **Features:** H1–H6.
- **Deliverables:** `media_production.sql` (`shoot_requests`, `shoots`,
  `equipment`, `equipment_checkouts`, `deliverables`); shoot calendar;
  equipment page; media library in Supabase Storage.
- **Capabilities:** `shoots.view/manage`, `equipment.view/manage`.
- **Depends on:** Phase 16, Phase 3.
- **Verify:** request a shoot, approve it, book equipment, deliver files;
  double-booking the same equipment is blocked.

### Phase 19 — Internal company work — کارهای داخلی شرکت

- **Goal:** company-wide requests, maintenance and notices.
- **Features:** I1–I6.
- **Deliverables:** `internal_work.sql` (`service_requests`,
  `announcements`, `announcement_reads`, `supply_items`); request boards per
  team; announcements with read receipts.
- **Capabilities:** `requests.view/manage`, `announcements.view/manage`.
- **Depends on:** Phase 16, Phase 3.
- **Verify:** file a printer request, assign and close it; announcement shows
  read counts; supply stock decreases on checkout.

### Phase 20 — Sales — فروش

- **Goal:** leads to revenue, linked to clients and calls.
- **Features:** J1–J7.
- **Deliverables:** `sales.sql` (`sales_leads`, `sales_deals`,
  `sales_targets`, `sales_products`); pipeline board; product catalog; targets
  page; sales KPI panel.
- **Capabilities:** `sales.view`, `sales.manage`.
- **Depends on:** Phase 16, Phase 12 (clients), Phase 3.
- **Verify:** move a lead through stages; deal values total per stage; link a
  deal to a client and see its call history; monthly target progress updates.

### Phase 21 — In-organization chat — گفت‌وگوی داخلی

- **Goal:** internal work conversations live next to the work, per org.
- **Features:** L1–L5 (L6–L8 follow in the same phase if capacity allows).
- **Deliverables:** `org_chat.sql` (`chat_channels`, `chat_channel_members`,
  `chat_messages`, `chat_receipts`); team channel auto-created with each team;
  announcement channel; mentions + unread badges; Realtime subscription scoped
  to the org; `/{org}/chat` page and a sidebar entry behind the `chat` toggle.
- **Capabilities:** `chat.view`, `chat.manage`.
- **Depends on:** Phase 0 (org context), Phase 4 (comments/activity), Phase 15
  (notifications), Phase 6 (toggles).
- **Verify:** two persons in one team chat live; a third person from another
  team cannot read the channel; a mention creates a notification; unread badges
  clear on read; messages are invisible to another org.

### Phase 22 — Messenger integrations — اتصال پیام‌رسان‌ها

- **Goal:** reach people where they already are without forking the data.
- **Features:** M1, M3, M4 (M2/M5–M7 as follow-ups).
- **Deliverables:** `integrations.sql` (`integrations`, `integration_links`,
  `message_outbox`, `inbound_events`); signed webhook route per provider;
  Telegram bot adapter + per-org binding UI; retry/backoff worker (cron route);
  SMS adapter for invites.
- **Capabilities:** `integrations.manage`.
- **Depends on:** Phase 21 (or Phase 4 for notifications-only mode).
- **Verify:** a chat mention reaches the linked Telegram chat; replying in
  Telegram lands back in the same in-app channel with the right author; a
  failing provider retries and then parks in the outbox; tokens never reach the
  browser.

---

## 7. In-organization chat vs. WhatsApp/Telegram — گفت‌وگو یا پیام‌رسان؟

### 7.1 Recommendation — پیشنهاد

**Agree with you, with a scope change.** Build chat _inside_ the dashboard — but
build it as **work-context messaging**, not as a general-purpose messenger:

- **Yes to in-app** for internal, org-scoped communication: team channels,
  announcement channel, comments/mentions on cards and requests.
- **No to replacing messengers.** Keep WhatsApp/Telegram (and Iranian
  messengers) as **adapters**: push notifications out, accept replies in, and
  keep the in-app store as the source of truth (§7.4).

Why in-app wins for internal work:

1. **Context beats a feed.** Most "chat" in a company is really a comment on a
   task, a request or an approval. A card comment already carries the object,
   the assignee and the permission check.
2. **Permissions.** In-app messages inherit the org + team + capability model
   and RLS. A Telegram group cannot be scoped per team, cannot hide a channel
   from a suspended member, and cannot enforce `reports.lunch` style scoping.
3. **Search, retention, audit.** You own the history: who was told what, who
   approved, what was deleted. Messenger history is owned by the platform.
4. **Multi-tenant safety.** A channel is a row with `organization_id`; a
   messenger group is a foreign object with no org boundary at all.
5. **RTL/Persian UX.** You control numerals, date formatting, mentions and
   keyboard behaviour.

Why not to make it the only channel:

- Field staff and clients do not open dashboards; they live in messengers.
- A real messenger (presence, typing, receipts, push, moderation, mobile) is a
  product on its own — it would starve Phases 1–20.
- External/client conversations must stay in WhatsApp for contractual and
  practical reasons (clients will not install anything).

### 7.2 Options compared — مقایسه گزینه‌ها

| Option                                 | Strength                                           | Weakness                                                                | Use it for                             |
| -------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------- |
| In-app channels & DMs                  | context, permissions, search, audit, org isolation | new habit, realtime + push effort                                       | internal team/work comms               |
| In-app comments only (A8)              | cheapest, contextual, already planned              | no free-form chat or presence                                           | discussion on cards/requests           |
| Telegram bot                           | free, simple Bot API, fast adoption                | filtered/unreliable in Iran, data outside, no RLS                       | notifications + quick replies          |
| WhatsApp Cloud API                     | where clients already are                          | Meta business verification, per-message pricing, 24h session, templates | **external/client** comms, call center |
| Iranian messengers (Bale/Eitaa/Rubika) | reachable domestically                             | smaller user base, uneven bot APIs                                      | staff without Telegram access          |
| SMS (Kavenegar/SMS.ir)                 | universal, no app                                  | cost per message, no threads                                            | invites, OTP, critical alerts          |

### 7.3 Build order — ترتیب ساخت

1. **Notification inbox (F1)** — even before chat: mentions, assignments, due
   dates. Telegram push is a one-day adapter on top of it.
2. **Team channel + mentions + unread** (L1, L4, L5) — 80% of the value.
3. **Announcement channel** (L2) — replaces scattered group messages.
4. **Threads, search, attachments** (L4/L7/L6).
5. **DMs** (L3) — last, because they are the hardest to moderate and the least
   tied to work.
6. **WhatsApp adapter** (M2) — only for the call-center module, never for
   internal HR-ish conversations.

### 7.4 Architecture — معماری

```
server action ──▶ chat_messages (organization_id, channel_id)
                      │
                      ├──▶ Supabase Realtime broadcast → open tabs
                      └──▶ message_outbox ──▶ adapter ──▶ Telegram / SMS / WhatsApp
signed webhook ──▶ inbound_events ──▶ chat_messages (same channel, external author)
```

Rules:

- **Outbox, not fire-and-forget.** Every external send is a row with attempts,
  backoff and a terminal `failed` state; server actions never call a provider
  directly.
- **Idempotency.** `integration_links(entity_type, entity_id)` + provider
  message ids prevent double delivery when a webhook is retried.
- **Secrets stay server-side.** Bot tokens live in a service-role-only table
  (encrypted), never in `organizations.settings` and never in props.
- **Raw events first.** Store the provider payload, then parse; a bad parser
  must never lose a message.
- **Channel-scoped RLS.** Reading a message requires the same membership check
  as the channel; search must respect it too.

### 7.5 Reality check for Iran — نکات عملی

- Telegram's API is frequently filtered; a server-side proxy/tunnel is part of
  the Telegram adapter's cost, not an afterthought.
- WhatsApp Cloud API needs a Meta business account, verification and
  international payment; budget weeks, not hours.
- Bale/Eitaa/Rubika are the pragmatic mobile reach for staff; treat them as
  adapters behind the same `integrations` interface rather than separate
  features.
- SMS remains the only channel that always works for invites and OTP; wire it
  into `organization_invites` early.

### 7.6 Anti-goals — چیزهایی که نمی‌سازیم

- No voice/video calls, no presence/typing indicators in v1.
- No cross-org channels (Slack Connect style) — a deliberate simplification.
- No messenger as a data store: if a decision matters, it belongs in a
  card/request/approval record, not only in chat.

---

## 8. Open questions & decisions needed — سوالات باز

1. **PBX provider** — which phone system (3CX, Asterisk, other) and version,
   so Phase 13 can build the right CDR adapter and number-matching rules.
2. **GitHub setup** — GitHub Cloud or Enterprise? One org or several?
   Fine-grained PAT per repo vs a GitHub App (recommended for webhooks)?
   Webhooks need a publicly reachable URL for the dashboard.
3. **Issue sync direction** — GitHub issues → dashboard cards only (safe), or
   two-way (risk of loops)?
4. **Email** — provider for optional email notifications (or keep in-app only).
5. **Attachment limits** — storage quota per card/project.
6. **Which teams get what** — initial `team_features` settings per team (e.g.
   IT: sprints + git; sales: call_center + sales; media: media + social;
   others: default).
7. **Social publishing** — manual publishing only (team posts outside the
   dashboard) vs API auto-publish (Meta/Instagram, Telegram Bot)? Auto-publish
   needs provider tokens and their review.
8. **Media storage volume** — how much footage/photo storage is expected
   (drives the storage tier and retention policy for H6).
9. **Sales sensitivity** — may deals carry real financial amounts in the
   dashboard, or should values stay labels until an ERP/CRM integration?
10. **Who can create orgs** — only a platform owner (recommended), or any org
    owner? Does a new org start empty or from a template (§K3)?
11. **Org branding** — logo, color and custom domain per org now or later?
    Custom domains imply DNS/TLS work outside Supabase.
12. **Global vs per-org usernames** — keep `username_key` global (recommended,
    no login change) or move login to `/{org}/login` and allow duplicates?
13. **Seats & limits** — is there a paid plan / seat cap per org, or is every
    org internal for now? This decides whether billing tables are needed at all.
14. **First org identity** — confirm the display name «کوروش پارس» and slug
    `kourosh-pars`; and whether the current owner account should be the platform
    `org.create` holder too.
15. **Which messenger do staff actually use** — Telegram, Bale, Eitaa, Rubika
    or WhatsApp? This decides the Phase 22 default adapter and whether a proxy
    is required.
16. **Chat retention & moderation** — how long are messages kept, who may
    delete a message, and is any of it legally discoverable?

---

## 9. How to edit this file — راهنمای ویرایش

- **Add a feature:** add a row in the matching §5 table (A–M) with its
  capability keys, phase and priority.
- **Reprioritize:** change the Priority cell (P0/P1/P2) or move the feature
  row's Phase number.
- **Change phases:** edit §6 directly — each phase lists its features by their
  A–M ids, so keep those ids consistent.
- **Mark a phase as delivered:** add ✅ before the phase title and update the
  change log below.
- **New capabilities:** list them in §4 first so phases can reference them.

## 10. Change log — تاریخچه تغییرات

| Date       | Change — تغییر                                                                                                                                                                                                                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-26 | Initial draft — پیش‌نویس اولیه                                                                                                                                                                                                                                                                                                               |
| 2026-11-26 | Added explicit priority system, deadlines, effort points and labels to the task list (A15–A18) and Phase 3 — افزودن اولویت، مهلت، امتیاز و برچسب به فهرست وظایف                                                                                                                                                                              |
| 2026-11-26 | Added department modules: social media (G), filming & photoshoots (H), internal company work (I), sales (J) plus cross-module enablers (K), new capabilities/toggles and Phases 16–20 — افزودن ماژول‌های سوشال مدیا، فیلم‌برداری و عکاسی، کارهای داخلی و فروش                                                                                |
| 2026-11-30 | Added §2 multi-organization foundation and Phase 0 (organizations, memberships, invite links, org-aware RLS, «کوروش پارس» backfill), org capabilities, chat/messenger toggles and features (L, M), Phases 21–22, and §7 in-app chat vs. Telegram/WhatsApp strategy — افزودن پایه چند سازمانی، لینک دعوت، گفت‌وگوی داخلی و اتصال پیام‌رسان‌ها |
| 2026-12-05 | «تحلیل کارها» now builds an automatic per-person daily worklog from completed task events and tracked time, with a person filter, manager scopes and the same breakdown in the print/PDF report — روزنگار خودکار هر نفر از کارهای انجام‌شده و زمان ثبت‌شده، با فیلتر فرد و دسترسی مدیران |
| 2026-12-06 | Analytics moved to a first-class `/{org}/analytics` tab in the reports sidebar, and the lunch report + day list merged into a single lunch tab (`/{org}/admin`, `?view=daily`) — انتقال تحلیل به تب مستقل و ادغام گزارش ناهار با لیست روز در یک تب |
| 2026-12-06 | Daily analytics became an HR-ready work report: time per project/task, end-of-day column/status and missed deadlines, without the raw activity noise — گزارش روزانه منابع انسانی با زمان هر پروژه و کار، وضعیت ستون و مهلت‌های ازدست‌رفته |
| 2026-12-06 | Daily analytics now defaults to «گزارش من»; team and organization viewers can explicitly filter to all authorized people or one person, with the same server-enforced scope in print/PDF — پیش‌فرض گزارش روزانه «گزارش من» است و مدیران می‌توانند افراد مجاز را برای مشاهده یا چاپ انتخاب کنند |
| 2026-12-06 | Added the post-creation onboarding wizard (company profile → feature modules → branding → teams/invite links) and per-org module toggles editable in settings — افزودن پرسشنامه راه‌اندازی سازمان و فعال/غیرفعال‌کردن بخش‌ها |
| 2026-12-06 | Org settings now hold real settings: the `/{org}` landing page (board vs employee tabs) and a creator-only two-step soft delete («منطقه خطر» → typed slug + acknowledgement) that archives the org so it disappears for everyone while the data stays in the database — تنظیم صفحه ورود سازمان و حذف نرم دو مرحله‌ای فقط توسط سازنده سازمان |
| 2026-12-06 | Invite links can now create the account: signed-out visitors to `/join/[token]` get a self-signup form (name, username, email, password) that provisions the account, signs them in and joins the org — ساخت حساب کاربری از لینک دعوت برای افرادی که هنوز حساب ندارند |
| 2026-12-06 | Onboarding moved into org creation (`/orgs/new`: company → features → brand → create → teams/invites), staff codes are generated automatically on every account creation and invite signup, and accounts/members/invites/roles merged into one «کاربران و دسترسی» admin tab — راه‌اندازی هم‌زمان با ساخت سازمان، کد پرسنلی خودکار و ادغام مدیریت کاربران، اعضا و دسترسی‌ها |
| 2026-12-06 | Task collaboration became a Jira-style single stream: comments, attachment cards (inline image preview, signed download) and the activity report share one conversation with a pinned composer (attachments + mentions) and a details sidebar instead of tabs — بازطراحی صفحه کار به سبک جیرا با جریان یکپارچه گفتگو، پیوست و رویدادها |