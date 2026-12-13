<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Employee Dashboard — Agent Guide

Persian (RTL) employee portal for an Iranian company: lunch reservations, welfare
services (coffee/tea/…), V2Ray configs, a colleague directory, and a
capability-driven admin/reporting area. UI copy is Persian; code, comments and
docs are English.

Keep this file current: when you add a route, capability, migration set or
convention, update the matching section in the same change.

## 1. Commands

| Command                  | Purpose                                                      |
| ------------------------ | ------------------------------------------------------------ |
| `npm run dev`            | Dev server (Turbopack). Regenerates the managed block above. |
| `npm run build`          | Production build. Must pass before calling work done.        |
| `npm start`              | Serve the production build.                                  |
| `npm run lint`           | ESLint (`eslint-config-next` core-web-vitals + TS).          |
| `npm run db:push`        | `supabase db push` — apply migrations to the linked project. |
| `npm run db:reset`       | `supabase db reset` — local stack rebuild.                   |
| `npm run db:types`       | Regenerate DB types (see §8 note about the output path).     |
| `npm run seed:employees` | Provision accounts from `supabase/seed/employees.csv`.       |

Verification loop: `npm run lint` → `npm run build`. There is no unit-test
suite; behaviour is verified through the build plus manual/DB checks.

## 2. Stack

- **Next.js 16.4.6** App Router, Turbopack, `cacheComponents: true`,
  `partialPrefetching: true` (`next.config.ts`).
- **React 19.3**, TypeScript strict, path alias `@/*` → repo root.
- **Tailwind CSS 4** via `@tailwindcss/turbopack`; shadcn/ui + `@base-ui/react`
  primitives, `lucide-react` + `@tabler/icons-react`, `sonner` toasts.
- **Fonts:** **Vazirmatn Soft** (rounded variant of Vazirmatn: 9 weights +
  variable) from the `vazirmatn-soft` npm package, imported as global CSS in
  `app/layout.tsx`. `--font-sans` is `"Vazirmatn Soft" → Vazirmatn → sans-serif`,
  with Google's Vazirmatn as the fallback face. `public/fonts/portal-sans.*` is
  unused and kept only for reference.
- **Supabase** (`@supabase/ssr`): Postgres + RLS + Auth (self-hosted GoTrue).
- `zod` for validation, `@tanstack/react-table` (admin tables), `recharts`
  (KPIs), `@dnd-kit/*` (drag & drop), `next-themes`.

Before writing framework code, read the version-matched guide under
`node_modules/next/dist/docs/` (see §11). Do not rely on pre-16 Next.js habits.

## 3. Next.js 16 rules specific to this repo

- **`proxy.ts`, not `middleware.ts`.** Root `proxy.ts` delegates to
  `lib/supabase/proxy.ts`, which refreshes the session with `getClaims()` and
  redirects unauthenticated traffic to `/login` (only `/login` and `/join/*` are
  reachable without a session — invite links are the sign-up surface). Never use
  `getSession()` for authorization — it trusts the cookie.
- **Blocking layouts opt out of instant rendering** with `export const instant = false`
  (`app/[org]/layout.tsx`, `app/[org]/admin/layout.tsx`, `app/page.tsx`,
  `app/orgs/page.tsx`). Do not wrap the sidebar in `<Suspense>` inside
  `SidebarProvider` — it caused a production hydration mismatch.
- **Tenant context comes from the URL.** `proxy.ts` resolves the first path
  segment via `my_organization_by_slug()` and stamps `x-organization-id` /
  `x-org-slug` on the request; `createClient()` forwards the id and
  `lib/auth/active-org.ts` re-checks membership in the `[org]` layout (404).
  Never trust a browser-supplied org id.
- **Call `await connection()`** before reading `searchParams`, the clock, or
  anything time-dependent (every admin page and `lib/auth/session.ts` do this).
  Cache Components otherwise flags `new Date()` / `Date.now()` at prerender.
- Stream slow, independent subtrees with `<Suspense>`; keep the shell server-rendered.
- Auth/user reads are deduped per request with React `cache()` (`getClaims`,
  `getCurrentProfile`, `getMyAccess`) — never add a module-level memo.
- Route handlers live in `app/**/route.ts` (`/[org]/admin/daily/export`,
  `/[org]/admin/users/export`, `/auth/signout`).

## 4. Repository map

```
app/
  layout.tsx                 root shell: <html lang="fa" dir="rtl">, fonts, toaster
  page.tsx                   `/` → default org, else first active, else `/orgs`
  orgs/                      organization picker
  orgs/new/                  org creation wizard: the onboarding interview runs
                             here (company → features → brand) and the org is
                             created at the brand step; teams + invite link come
                             next, so the dashboard is only reachable afterwards
  [org]/layout.tsx           sidebar + header shell; resolves org + membership
  [org]/page.tsx             home tabs: lunch | services | config (?tab=);
                             a bare /{org} opens the org board instead
  [org]/org/                 organization board: pinned posts + overview
  [org]/directory/           colleague directory
  [org]/forms/               request forms: overview, /new composer, [id], /print
  [org]/projects/            projects dashboard, /new, [id] Kanban + details +
                             [id]/tasks/[taskId] collaboration page/dialog
  [org]/@modal/              intercepted task-detail dialog; direct route remains
                             the full-page fallback
  [org]/tasks/               cross-project «کارهای من» (the old ?view=analytics
                             links redirect to /analytics)
  [org]/analytics/           first-class «تحلیل و روزنگار کارها» report tab
  [org]/onboarding/          re-run editor for the same questionnaire (org
                             settings links here); creation uses /orgs/new
  (print)/[org]/forms/[id]/print/  A4 print/PDF route without the org shell
  (print)/[org]/tasks/analytics/print/  A4 activity report print/PDF
  [org]/admin/               capability-gated area (layout redirects if none)
    page.tsx                 lunch tab: monthly report + ?view=daily day list
                             (reports.lunch; guests stay lunch.manage)
    menu/                    weekly menu, overrides, price/window (menu.manage)
    services/                service report + catalogue CRUD (services.manage)
    daily/                   legacy route → /admin/lunch?view=daily; /export CSV
    team/                    team activity feed (team.activity)
    users/                   «کاربران و دسترسی»: one tab with ?view=accounts
                             (account CRUD, users.view/users.manage), ?view=members
                             (org members + invite links, org.members.*) and
                             ?view=access (role matrix + categories,
                             permissions.manage/teams.manage); /export CSV
    members/                 legacy route → /admin/users?view=members
    permissions/             legacy route → /admin/users?view=access; the
                             teams/[id] and people/[id] detail pages stay here
    forms/                   all requests + custom templates (forms.manage)
    settings/                org profile + branding + module toggles +
                             general (home page) + creator-only soft delete (org.manage)
    config/                  V2Ray admin (digital.manage)
    events/                  main/secondary org events (org.events.manage)
  join/[token]/              invite page: signed-out visitors get the
                             self-signup form, signed-in users just accept
  login/  change-password/   global username/password auth (no open signup)
  auth/signout/route.ts      clears the session for deactivated accounts
components/
  app-sidebar.tsx            capability-driven nav (سازمان، خدمات، کار و پروژه‌ها، گزارش‌ها، مدیریت)
  org-switcher.tsx           shadcn-style org switcher in the sidebar header
  nav-main.tsx  nav-user.tsx
  tabs/tab-content.tsx       employee tabs
  lunch/  services/  digital/  admin/   feature components
  forms/                     composer, signature pad, detail, print sheet
  projects/                  project grid, dynamic Kanban, task assignment and timers
  onboarding/                re-run editor for the org questionnaire
  org/                       creation wizard used by /orgs/new
  shared/persian-calendar.tsx          Persian date helpers (client-safe)
  ui/                        shadcn primitives (single source for UI atoms)
lib/
  auth/     roles, scopes catalogue, permissions resolver, session, actions,
            active-org (org slug → membership for the `[org]` tree)
  data/     server-only Supabase loaders per module (no JSX)
  lunch/ services/ digital/  "use server" actions + module types
  forms/    templates, shared types, submit/upload/decision actions
  projects/ types, create/update/member/task actions
  org/      module catalogue + per-request module guard (client-safe catalogue)
  supabase/ client (browser), server (RSC/actions), admin (service role),
            proxy (session refresh), env, models (app types), types (DB types)
  v2ray/xui.ts              3x-ui panel client (server-only)
supabase/
  migrations/               numbered SQL, applied in filename order
  seed/employees.example.csv
scripts/provision-employees.mjs
plan.md                     delivered-feature log; dashboard_plans.md is roadmap
```

### Feature modules

| Module (UI)               | Route / entry                                         | Capability                                               | Loader → actions                                                                           |
| ------------------------- | ----------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| راه‌اندازی سازمان         | `/orgs/new` (creation), `/[org]/onboarding` (re-run)  | `org.manage` (`all`)                                     | `app/orgs/new/actions.ts` + `app/[org]/onboarding/actions.ts` → settings `modules`/profile |
| ناهار (lunch booking)     | `/[org]/?tab=lunch`                                   | `lunch.view`                                             | `lib/data/lunch.ts` → `lib/lunch/actions.ts`                                               |
| سرویس‌ها (coffee, tea, …) | `/[org]/?tab=services`                                | `services.view`                                          | `lib/data/services.ts` → `lib/services/actions.ts`                                         |
| کانفیگ (V2Ray)            | `/[org]/?tab=config`                                  | `config.view`                                            | `lib/data/digital.ts` → `lib/digital/actions.ts`                                           |
| فرم‌ها و درخواست‌ها       | `/[org]/forms`, `/new`, `/[id]`, `/[id]/print`        | `forms.view`                                             | `lib/data/forms.ts` → `lib/forms/actions.ts`                                               |
| تأیید و بررسی فرم‌ها      | same pages (action panels)                            | `forms.approve` / `forms.review`                         | RPCs `decide_form_manager`, `decide_form`                                                  |
| مدیریت فرم‌ها             | `/[org]/admin/forms`                                  | `forms.manage`                                           | `lib/data/forms.ts` → `app/[org]/admin/forms/actions.ts`                                   |
| پروژه‌ها                  | `/[org]/projects`, `/new`, `/[id]`                    | `projects.view` (self/team/all)                          | `lib/data/projects.ts` → `lib/projects/actions.ts`                                         |
| کارهای من                 | `/[org]/tasks`                                        | `projects.view`                                          | `lib/data/projects.ts`                                                                     |
| تحلیل کارها + روزنگار     | `/[org]/analytics`, `/[org]/tasks/analytics/print`    | `projects.view`                                          | `lib/data/projects.ts` → `lib/projects/analytics.ts` (per-person grouping)                 |
| مدیریت همه پروژه‌ها       | same project pages                                    | `projects.manage` (`all`)                                | RPCs `update_project`, `set_project_archived`, member RPCs                                 |
| برد سازمان                | `/[org]/org`                                          | `org.board.view` / `org.board.post` / `org.board.manage` | `lib/data/org-board.ts` → `app/[org]/org/actions.ts`                                       |
| همکاران (directory)       | `/[org]/directory`                                    | `directory.view`                                         | `lib/data/directory.ts`                                                                    |
| گزارش و لیست روز ناهار    | `/[org]/admin` (`?view=daily`), `…/daily/export`      | `reports.lunch` (+ `lunch.manage` for guests)            | `lib/data/admin-report.ts`, `lib/data/admin-daily.ts` → `app/[org]/admin/daily/actions.ts` |
| منو و تنظیمات ناهار       | `/[org]/admin/menu`                                   | `menu.manage`                                            | `lib/data/admin-menu.ts` → page actions                                                    |
| گزارش و مدیریت سرویس‌ها   | `/[org]/admin/services`                               | `reports.services` / `services.manage`                   | `lib/data/admin-services.ts` → page actions                                                |
| فعالیت تیم                | `/[org]/admin/team`                                   | `team.activity`                                          | `lib/data/team-activity.ts`                                                                |
| کاربران و دسترسی          | `/[org]/admin/users` (`?view=accounts                 | members                                                  | access`), `…/export`                                                                       | `users.view`/`users.manage`, `org.members.*`, `permissions.manage`/`teams.manage` | `lib/data/admin-users.ts`, `admin-members.ts`, `admin-permissions.ts` → page actions |
| تنظیمات سازمان            | `/[org]/admin/settings`                               | `org.manage`                                             | `lib/data/admin-org-settings.ts` → `app/[org]/admin/settings/actions.ts`                   |
| پذیرش دعوت                | `/join/[token]`                                       | invite token holder (public)                             | `app/join/actions.ts` → self-signup + `accept_organization_invite()`                       |
| دسترسی‌ها، تیم‌ها، افراد  | `/[org]/admin/users?view=access`, `/permissions/teams | people/…`                                                | `permissions.manage` / `teams.manage`                                                      | `lib/data/admin-permissions.ts`                                                   |
| کانفیگ‌ها (admin)         | `/[org]/admin/config`                                 | `digital.manage`                                         | `lib/data/digital.ts` → page actions                                                       |
| مدیریت رویدادها           | `/[org]/admin/events`                                 | `org.events.manage`                                      | `lib/data/admin-events.ts` → `app/[org]/admin/events/actions.ts`                           |

## 5. Auth & access model

Five roles, ordered `employee < manager < ceo < admin < owner` (`lib/auth/roles.ts`),
stored in `auth.users.raw_app_meta_data.role` and mirrored on `profiles.role`.
`owner` bypasses all grant resolution.

Capabilities are declared **twice on purpose** and must stay in sync:

1. SQL: `access_capabilities` + `access_grants` in `supabase/migrations/`.
2. App: `CAPABILITIES`, `CAPABILITY_LABELS`, `CAPABILITY_SCOPES`,
   `CATEGORY_MODULES`, `ROLE_DEFAULT_SCOPES`, `ADMIN_AREA_CAPABILITIES` in
   `lib/auth/scopes.ts`.

Scopes: `none | self | team | all`. Grants resolve in SQL in this order —
role → team → team-manager → person exception. Grants widen (widest wins); a
`deny` at team/team-manager narrows; the person exception is final.

- Server guards: `getMyAccess()` (cached), `requireCapability`,
  `requireFullCapability`, `hasAnyAdminAccess` in `lib/auth/permissions.ts`.
  Org routes use `getMyAccessForOrg(orgId)`, `requireOrgCapability` and
  `requireOrgFullCapability`, and `requireActiveOrganization(slug)` from
  `lib/auth/active-org.ts`.
- **Every admin page and every admin server action re-checks its capability.**
  `app/(app)/admin/layout.tsx` only keeps capability-less users out of the area.
- Hiding UI is never the control: RLS plus loader scoping (`lib/data/scope.ts`)
  must enforce the same rule. A manager cannot read another team's rows even
  with a crafted request.
- Category-aware capabilities (`lunch.view`, `menu.manage`, `reports.lunch`,
  `services.view`, `services.manage`, `reports.services`) resolve a per-category
  scope via `access.categoryScope(capability, categoryId)`.
- Forms use four capabilities: `forms.view` (submit + own forms),
  `forms.approve` (team manager step; `team`/`all`), `forms.review` (routed
  final decision; `team`/`all`) and `forms.manage` (all forms + templates).
  Status changes only happen through security-definer RPCs, never direct
  updates; signatures are PNG data URLs and attachments live in the private
  `form-attachments` bucket (signed upload/read URLs).
- Projects use `projects.view` with `self | team | all`: employees see projects
  they belong to (directly or through a team grant), managers with `team` also
  see projects their team members are in (and projects granted to their teams),
  and CEO/admin/owner with `all` see every project. `projects.manage = all`
  (admin/owner) manages any project; project creators always manage their own.
  Visibility rows are `project_members` rows with either `user_id` (individual)
  or `department_id` (whole team). Tasks inherit project visibility; project
  creators/admins decide project membership, while project viewers can create,
  edit and move tasks. The workflow migration adds ordered per-project columns,
  multi-person/team task assignments, due times, persisted work sessions and
  append-only task/project events. Default columns preserve todo/doing/done
  semantics for existing filters and analytics. `/[org]/tasks` includes completed
  work by default, with undo, details and a link back to its board.
- Role changes and password resets use the service-role key through server
  actions only — RLS cannot write `app_metadata`.
- **Organizations (Phase 0, in progress):** `organizations`,
  `organization_members` and `organization_invites` exist; «کوروش پارس» is
  backfilled and flagged `is_default`, so `/` always opens it for members and
  every tenant table carries `organization_id`, and the resolvers + RLS all
  resolve inside the current org. Routes live under `app/[org]/`; the proxy
  resolves the slug into the `x-organization-id`/`x-org-slug` request headers
  (validated membership), and `createClient()` forwards them. Any signed-in user
  can create one free org via `/orgs`. **Creation runs the whole onboarding
  interview first** (`/orgs/new`): company + slug → modules → branding, and only
  that last step calls `create_organization()` and writes the settings with
  `onboarded_at` (so the first dashboard visit is already configured); teams and
  an invite link follow in the same wizard before it redirects to `/{org}`. The
  paid-quota guard (`can_create_organization`) gates the page and the action.
  `/[org]/onboarding` remains as the re-run editor linked from settings.
  Members and invite links live in
  `/[org]/admin/users?view=members` (`org.members.manage` / `org.members.invite`)
  and
  `/join/[token]` accepts a hashed token: a signed-in user just joins, while a
  signed-out visitor gets a **self-signup form** (name, username, email,
  password) — the server action creates the account with the service role,
  signs them in and joins through the same RPC, because no account exists for
  them yet (`preview_organization_invite_public()` is the only `anon`-callable
  RPC and never returns the invited email or tenant data). Branding (name,
  tagline, logo upload to the public
  `org-assets` bucket, colour behind the logo tile) is `/[org]/admin/settings`
  behind `org.manage`; an empty logo renders `/logo/logo.png` and an empty colour
  keeps the tile transparent. **Organization modules** are product toggles
  stored in `organizations.settings.modules` (missing key = enabled): the
  creation wizard sets them, and
  `/[org]/admin/settings` edits the same values later behind `org.manage`.
  `lib/org/modules.ts` is the client-safe catalogue, `lib/org/current.ts`
  (`requireOrgModule`) guards module-owned pages, and the sidebar hides
  disabled modules — capabilities stay the authorization layer, so a hidden
  module remains protected by RLS/capability checks. **General settings** add
  `organizations.settings.home` (`board` = the org board, `tabs` = the employee
  lunch/services/config tabs) as the landing page for `/{org}`. Settings is the
  single place for organization-level configuration — company profile, branding,
  **section (module) toggles**, landing page, the re-run wizard link and the
  creator-only danger zone — and it links straight to **roles & access** in
  «کاربران و دسترسی → دسترسی‌ها» (`/[org]/admin/users?view=access`) for
  `permissions.manage` holders; non-owners see a “ask the owner” hint instead.
  **People and access are one admin tab** at `/[org]/admin/users` with
  `?view=accounts | members | access`: accounts (users.view/users.manage),
  members + invite links (org.members.\*) and the role matrix, teams and person
  exceptions (`permissions.manage`; team/person detail pages keep
  `teams.manage`). Each view keeps its own
  capability guard and the sidebar shows a single «کاربران و دسترسی» entry;
  `/[org]/admin/members` and `/[org]/admin/permissions` are legacy redirects.
  **Staff codes are always generated on creation** (`lib/auth/employee-code.ts`,
  `st-xxxxxx`): the admin form pre-fills a suggestion, `users.manage` creation
  and invite self-signup fall back to a generated unused code, and the code
  stays editable afterwards. It is also the synthetic login address
  (`emp-<code>@<domain>`).
  **Organization deletion is a creator-only soft delete:** «منطقه خطر» in
  `/[org]/admin/settings` reveals a two-step confirmation (typed slug +
  acknowledgement + `window.confirm`) and calls `archive_organization(uuid)`,
  which sets `status = 'archived'` plus `archived_at`/`archived_by` after
  checking `organizations.created_by` and frees the slug (renamed to
  `<slug>-del-<timestamp>`, original kept in `settings.archived_slug`). The trigger
  `protect_organization_status` blocks any other status change from an
  authenticated session, so a promoted owner cannot archive it either. Every
  resolver (`is_org_member`, `my_organizations`, `my_organization_by_slug`,
  `current_organization_id`) only accepts `status = 'active'`, so the org
  disappears for all members while the rows stay in place for support/restore
  (service role can flip the status back). Still pending: org-scoping the
  remaining service-role reads.

## 6. Data & mutation conventions

- **Reads** go through `lib/data/*.ts` (`server-only`) and return plain,
  serializable objects for server components. Do not query Supabase directly in
  page components or client components.
- **Writes** live in `"use server"` action modules: `lib/<module>/actions.ts` or
  `app/**/actions.ts`. Validate with `zod`, re-check capability, return a typed
  result, and call `revalidatePath()` explicitly.
- Prefer **atomic RPCs** for multi-table changes (e.g. `set_role_grants`,
  `set_subject_grants`, `prepare_service_order`).
- **Degrade gracefully before a migration lands**: wrap optional tables/columns
  with `isMissingRelation(error)` from `lib/data/errors.ts` and render a setup
  hint instead of crashing.
- Use the right client: `lib/supabase/server.ts` in RSC/actions,
  `lib/supabase/client.ts` in the browser, `lib/supabase/admin.ts` (service role)
  only server-side for provisioning, login-email lookup, `auth.users` reads and
  panel work. Never import the service-role client into a client component.
- Prices are snapshotted on the row (`price_irt` / `unit_price_irt`); never join
  live prices into history.
- Dates are Postgres `date` for the Tehran calendar day; convert with
  `components/shared/persian-calendar.tsx`. Use `today_tehran`/`can_reserve`
  semantics — do not reimplement booking rules in JS alone.
- For roles other than `admin`/`owner`, same-day lunch bookings exist only on
  `/admin/daily`: `can_manage_reservation_day` allows today until 11:00 Tehran
  (`before_lunch_cutoff()`) for anyone who can open the page (`reports.lunch`;
  `lunch.manage` additionally covers guests).
  On the employee home tab, `admin` («مدیر سیستم») and `owner` can reserve on
  any available date, including past dates; all other roles stay on
  `min_lead_days`. In `/admin/lunch?view=daily`, admins and owners can also
  select past dates and reserve for employees on explicitly closed menu dates;
  Friday/no-menu and guest rules remain unchanged. Mirror these rules in UI
  and SQL; scoped staff
  inserts/deletes go through `can_view_user(..., 'reports.lunch')`.

## 7. UI conventions

- Persian RTL throughout; use `dir="rtl"`-safe spacing and Persian numerals via
  the existing calendar helpers.
- Reuse `components/ui/*` primitives and the `cn()` helper; add shadcn
  components through `components.json` rather than hand-rolling variants.
- Sidebar: `collapsible="icon"`, state persisted in the `sidebar_state` cookie
  and read server-side in `app/(app)/layout.tsx`. Nav is built by capability in
  `components/app-sidebar.tsx` — new sections belong in `buildNav`.
- Mobile: the month grid is read-only below 768px (selection only); the day card
  carousel is the booking surface.
- Feedback uses `sonner`; destructive actions require the existing confirm
  components (`components/admin/confirm-submit.tsx`).
- Any date the user picks (events, schedules) uses
  `components/shared/shamsi-date-picker.tsx`: Shamsi or Gregorian, writing the
  same hidden ISO value that server actions expect. Times are Tehran wall-clock.
- Project task filters are shared by the cross-project task list and project
  boards. Keep the common `q`, `status`, `priority`, `due`, and `assignee` query
  parameters normalized in `lib/projects/task-filters.ts`, render them through
  `components/projects/project-task-filter-panel.tsx`, and use the shared
  predicate for task filtering. The URL is the source of truth so filters
  survive refreshes and navigation between a project board and «کارهای من».
  Keep project-dashboard filters and analytics/report filters specific to their
  own entities rather than folding them into the task-filter schema. Server-side
  task visibility and authorization remain enforced independently of UI filters.

## 8. Database & migrations

- Add migrations as `supabase/migrations/<timestamp>_<snake_case>.sql`, applied
  in filename order. Never edit an applied migration; add a new one.
- Each new table/function needs: `alter table … enable row level security`,
  explicit policies, and column/table grants. Category-scoped tables carry
  `category_id` and check the resolved category scope.
- Extend the SQL capability catalogue and default grants in the same migration,
  then mirror them in `lib/auth/scopes.ts`.
- Keep `supabase/README.md`'s numbered migration order in sync — it lists every
  applied migration in order. Add a numbered entry whenever you add a migration.
- `npm run db:types` writes `lib/supabase/types.generated.ts`, while the app
  imports `lib/supabase/types.ts`. Reconcile the path before regenerating, and
  keep `lib/supabase/models.ts` (app-facing types) aligned by hand.

## 9. Environment

Copy `.env.example` → `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `EMPLOYEE_EMAIL_DOMAIN` (default `staff.local`) for `emp-<code>@<domain>` logins
- `NEXT_PUBLIC_SITE_URL` — public origin used for absolute Open Graph/Twitter
  share URLs (`metadataBase`); falls back to localhost in development
- `XUI_BASE_URL` / `XUI_USERNAME` / `XUI_PASSWORD`, optional `XUI_SUB_BASE_URL`
  (3x-ui V2Ray panel; absent → the «کانفیگ» tab shows a setup notice)

Read env through `lib/supabase/env.ts` helpers, not `process.env` inline.

## 10. Definition of done

1. Capability check on the page **and** every server action it exposes.
2. RLS/loader scoping matches the UI, including category scopes.
3. `isMissingRelation` fallback for anything added by a new migration.
4. Persian copy, RTL layout, loading/empty/error states covered.
5. `npm run lint` and `npm run build` pass.
6. `AGENTS.md`, `plan.md` (delivered features) and `supabase/README.md`
   (migration order) updated in the same change.

## 11. Reference docs

- Framework: `node_modules/next/dist/docs/01-app/01-getting-started/` —
  `08-caching.md`, `16-proxy.md`, `06-fetching-data.md`, `07-mutating-data.md`,
  `18-upgrading.md`; guides in `01-app/02-guides/` (`authentication.md`,
  `authentication-with-cache-components.md`, `forms.md`, `environment-variables.md`).
- Supabase/project intent: `plan.md` (what exists and why),
  `dashboard_plans.md` (roadmap), `supabase/README.md` (DB setup, roles, access).
- **Phase 0 (in progress):** orgs, memberships, invites, tenant columns + RLS,
  the `/[org]` route tree, the org switcher, `/orgs` and one-free-org creation
  are in. Still pending: `/join/[token]`, members/settings (branding) pages and
  org-scoping the last service-role reads. Do not add tenant tables without
  `organization_id`.

  Forms (Phase 0-complete): `/[org]/forms` + `/[org]/admin/forms` are in, with
  the `forms.*` capabilities seeded for every org, snapshotted submission data,
  manager/reviewer signatures, signed-URL attachments and an A4 print route under
  `app/(print)/` that deliberately bypasses the sidebar shell.

  Projects (Phase 1 with workflow/card foundations): `projects`,
  `project_members`, `project_tasks`, `project_columns` and
  `project_task_members` implement project visibility, dynamic Kanban columns,
  multi-person/team task assignments and seven priorities. Task deadline
  countdowns/reminders and user work timers are on the board and `/[org]/tasks`;
  `project_task_events` and `project_task_time_entries` persist analytics-ready
  history. Project membership/settings stay in the collapsed «جزئیات پروژه»
  disclosure. The cross-project «کارهای من» view groups tasks by their project
  column names. Each user has one active timer per organization; starting a
  different task closes the previous session. The workflow features require
  `20261203170000_project_workflow_analytics.sql`; before it is applied the
  project board falls back to the original three statuses and single assignee.
  The `/[org]/projects` dashboard also has a project/task timer picker; project
  totals include every visible contributor through the
  `get_project_task_time_summary` RPC and require
  `20261203180000_project_timer_summary.sql`.
  Task collaboration lives at `/[org]/projects/[id]/tasks/[taskId]`:
  comments can notify selected project members, private attachments use
  signed uploads and downloads. The view is **Jira-style with no tabs**: one
  chronological conversation stream mixes comments, attachment cards (inline
  image preview, signed download, delete) and the task/comment/attachment
  activity report, with a pinned composer (text + attached files + mention
  picker, Ctrl+Enter) and a details sidebar (status, priority, column, due
  date, creator, project link). In-app board links open this route in a dialog;
  direct URL remains a full-page fallback. Task cards show expandable recent
  comments and unread activity badges, cleared when the task or comments are
  opened. `/[org]/tasks` shows unread mention notifications.
  Apply `20261203190000_project_collaboration.sql` after
  `20261203170000_project_workflow_analytics.sql` to enable collaboration.
  The «تحلیل کارها» tab at `/[org]/analytics` (first-class sidebar entry; the
  old `/[org]/tasks?view=analytics` URLs redirect there) reports daily, weekly
  (Saturday–Friday) and monthly events and tracked time in Tehran time.
  **Daily is an HR-ready work report** (`lib/data/projects.ts`
  `loadHrDailyReport` → `buildHrDailyReport` in `lib/projects/analytics.ts`):
  per person it lists the time spent per project and per task, each task's
  column/state at the end of that day (reconstructed from `project_task_events`,
  not the current row), and the deadlines that were already missed and are still
  open (direct `project_task_members`/legacy `assignee_id` assignments, flagged
  «انجام نشد» with days late). Done tasks show their start (first tracked
  session that day) and finish time; open tasks show the time spent so far and
  the task's creation date. It deliberately ignores noise events
  (creation/deletion/assignment changes). Weekly/monthly keep the event feed and
  the per-person «روزنگار اعضا» worklog built from completed tasks
  (`task_moved → done`) + tracker intervals. A person filter narrows any report
  inside the viewer's scope. Employees see themselves, team managers see their
  team (including department managers via
  `20261205120000_project_team_manager_visibility.sql`), and all-scope access
  sees the organization. Its browser print route supports Save as PDF and
  includes the same per-person breakdown. Reports default to the current user;
  team/all-scope viewers explicitly select all authorized people or one person,
  and print preserves the filter. Employees remain limited to their own report.
  Apply
  `20261203200000_project_activity_analytics.sql` after collaboration to enable
  project/task description snapshots, comment previews and per-user unread
  activity markers.
