import Link from "next/link";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ListTodoIcon,
  ShieldCheckIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";

import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { ProjectColumnsManager } from "@/components/projects/project-columns-manager";
import { PersonAvatar } from "@/components/projects/project-badges";
import { ProjectBoard } from "@/components/projects/project-board";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addProjectMembers,
  removeProjectMember,
  setProjectArchived,
  updateProject,
} from "@/lib/projects/actions";
import type { ProjectDetail } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});

function formatDate(iso: string | null): string {
  return iso ? dateFormatter.format(new Date(iso)) : "—";
}

function MembersCard({ detail }: { detail: ProjectDetail }) {
  const directUserIds = new Set(detail.people.map((person) => person.id));
  const teamIds = new Set(detail.teams.map((team) => team.id));
  const availableTeams = detail.formOptions.teams.filter(
    (team) => !teamIds.has(team.id),
  );
  const availablePeople = detail.formOptions.people.filter(
    (person) => !directUserIds.has(person.id),
  );

  return (
    <section className="rounded-xl border bg-card p-3">
      <header className="flex items-center gap-1.5">
        <UsersIcon className="size-3.5 text-muted-foreground" />
        <h2 className="text-xs font-semibold">اعضای پروژه</h2>
        <span className="rounded-full bg-muted px-1.5 text-[9px] text-muted-foreground">
          {detail.project.memberCount}
        </span>
      </header>

      <div className="mt-2 space-y-3">
        <div>
          <h3 className="text-[10px] font-medium text-muted-foreground">
            تیم‌های کامل ({detail.teams.length})
          </h3>
          {detail.teams.length === 0 ? (
            <p className="mt-1 rounded-lg border border-dashed bg-muted/20 px-2 py-2 text-[10px] text-muted-foreground">
              تیمی اضافه نشده است.
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1">
              {detail.teams.map((team) => (
                <li
                  key={team.id}
                  className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
                >
                  <span className="min-w-0 flex-1 truncate text-[11px]">
                    {team.name}
                  </span>
                  <span className="text-[9px] text-muted-foreground">
                    {team.memberCount} نفر
                  </span>
                  {detail.canManage && team.membershipId ? (
                    <AdminForm
                      action={removeProjectMember}
                      hideSubmit
                      className="inline-flex"
                    >
                      <input
                        type="hidden"
                        name="member_id"
                        value={team.membershipId}
                      />
                      <ConfirmSubmit
                        message={`تیم «${team.name}» از پروژه حذف شود؟`}
                      >
                        حذف
                      </ConfirmSubmit>
                    </AdminForm>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-[10px] font-medium text-muted-foreground">
            افراد ({detail.people.length})
          </h3>
          {detail.people.length === 0 ? (
            <p className="mt-1 rounded-lg border border-dashed bg-muted/20 px-2 py-2 text-[10px] text-muted-foreground">
              فردی مستقیماً اضافه نشده است.
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1">
              {detail.people.map((person) => (
                <li
                  key={person.id}
                  className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px]">
                      {person.name}
                    </span>
                    <span className="block text-[9px] text-muted-foreground">
                      {person.department ?? "بدون واحد"}
                    </span>
                  </span>
                  {detail.canManage && person.membershipId ? (
                    <AdminForm
                      action={removeProjectMember}
                      hideSubmit
                      className="inline-flex"
                    >
                      <input
                        type="hidden"
                        name="member_id"
                        value={person.membershipId}
                      />
                      <ConfirmSubmit
                        message={`«${person.name}» از پروژه حذف شود؟`}
                      >
                        حذف
                      </ConfirmSubmit>
                    </AdminForm>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        {detail.canManage ? (
          <details className="rounded-xl border bg-muted/10 p-2.5">
            <summary className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
              <UserPlusIcon className="size-3.5" />
              افزودن عضو
            </summary>
            <div className="mt-2 space-y-3 border-t pt-2">
              <AdminForm
                action={addProjectMembers}
                submitLabel="افزودن تیم"
                className="space-y-1"
              >
                <label className="block text-[10px] text-muted-foreground">
                  کل تیم
                </label>
                <select
                  name="team_ids"
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    انتخاب تیم…
                  </option>
                  {availableTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name} ({team.memberCount} نفر)
                    </option>
                  ))}
                </select>
              </AdminForm>

              <AdminForm
                action={addProjectMembers}
                submitLabel="افزودن فرد"
                className="space-y-1"
              >
                <label className="block text-[10px] text-muted-foreground">
                  یک نفر
                </label>
                <select
                  name="user_ids"
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    انتخاب فرد…
                  </option>
                  {availablePeople.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.fullName}
                      {person.department ? ` · ${person.department}` : ""}
                    </option>
                  ))}
                </select>
              </AdminForm>
            </div>
          </details>
        ) : null}
      </div>
    </section>
  );
}

function ProjectSettingsCard({ detail }: { detail: ProjectDetail }) {
  if (!detail.canManage) return null;

  return (
    <section className="rounded-xl border bg-card p-3">
      <h2 className="text-xs font-semibold">تنظیمات پروژه</h2>
      <AdminForm
        action={updateProject}
        submitLabel="ذخیره تغییرات"
        className="mt-2 space-y-2"
      >
        <input type="hidden" name="id" value={detail.project.id} />
        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span>نام پروژه</span>
          <Input
            name="name"
            defaultValue={detail.project.name}
            maxLength={120}
            required
            className="h-8"
          />
        </label>
        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span>توضیح</span>
          <textarea
            name="description"
            rows={2}
            maxLength={2000}
            defaultValue={detail.project.description ?? ""}
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-xs leading-5 outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span>رنگ</span>
            <input
              type="color"
              name="color"
              defaultValue={detail.project.color}
              className="h-8 w-full cursor-pointer rounded-lg border border-input bg-transparent"
            />
          </label>
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span>آیکون</span>
            <Input
              name="icon"
              defaultValue={detail.project.icon}
              maxLength={16}
              className="h-8"
            />
          </label>
        </div>
      </AdminForm>

      <div className="mt-3 border-t pt-3">
        <AdminForm
          action={setProjectArchived}
          hideSubmit
          className="flex items-center justify-between gap-2"
        >
          <input type="hidden" name="id" value={detail.project.id} />
          <input
            type="hidden"
            name="archived"
            value={detail.project.status === "archived" ? "false" : "true"}
          />
          <p className="text-[10px] text-muted-foreground">
            {detail.project.status === "archived"
              ? "پروژه در بایگانی است."
              : "بایگانی پروژه را از فهرست فعال پنهان می‌کند."}
          </p>
          <ConfirmSubmit
            message={
              detail.project.status === "archived"
                ? "پروژه از بایگانی خارج شود؟"
                : "پروژه بایگانی شود؟"
            }
            variant="outline"
          >
            <span className="inline-flex items-center gap-1">
              {detail.project.status === "archived" ? (
                <ArchiveRestoreIcon className="size-3" />
              ) : (
                <ArchiveIcon className="size-3" />
              )}
              {detail.project.status === "archived"
                ? "خروج از بایگانی"
                : "بایگانی"}
            </span>
          </ConfirmSubmit>
        </AdminForm>
      </div>
    </section>
  );
}

function ProgressSummary({
  done,
  open,
  total,
  members,
}: {
  done: number;
  open: number;
  total: number;
  members: number;
}) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <section className="rounded-xl border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold">پیشرفت</h2>
        <span className="text-[10px] text-muted-foreground">
          {done} از {total} کار · {percent}%
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-emerald-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
        {[
          { label: "باز", value: open },
          { label: "انجام‌شده", value: done },
          { label: "اعضا", value: members },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg bg-muted/30 py-1.5"
          >
            <p className="text-sm font-bold tabular-nums">{item.value}</p>
            <p className="text-[9px] text-muted-foreground">{item.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ProjectDetailView({
  detail,
  orgSlug,
}: {
  detail: ProjectDetail;
  orgSlug: string;
}) {
  const total = detail.tasks.length;
  const done = detail.tasks.filter((task) => task.status === "done").length;
  const open = total - done;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const defaultAssigneeId = detail.assignablePeople.some(
    (person) => person.id === detail.viewerId,
  )
    ? detail.viewerId
    : "";

  return (
    <div className="space-y-4">
      <header className="space-y-2.5 border-b pb-3">
        <nav className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <Link
            href={`/${orgSlug}/projects`}
            className="transition-colors hover:text-foreground"
          >
            پروژه‌ها
          </Link>
          <ChevronLeftIcon className="size-3" aria-hidden />
          <span className="truncate text-foreground">
            {detail.project.name}
          </span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-xl"
              style={{
                backgroundColor: `${detail.project.color}1f`,
                color: detail.project.color,
              }}
            >
              {detail.project.icon}
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                  {detail.project.name}
                </h1>
                {detail.project.status === "archived" ? (
                  <Badge
                    variant="outline"
                    className="h-auto px-1.5 py-0 text-[9px] text-muted-foreground"
                  >
                    بایگانی
                  </Badge>
                ) : null}
                {detail.canManage ? (
                  <Badge
                    variant="outline"
                    className="h-auto gap-0.5 border-primary/30 px-1.5 py-0 text-[9px] text-primary"
                  >
                    <ShieldCheckIcon className="size-2.5" />
                    مدیر پروژه
                  </Badge>
                ) : null}
              </div>

              <p className="mt-0.5 line-clamp-2 max-w-3xl text-[11px] leading-5 text-muted-foreground">
                {detail.project.description || "بدون توضیح"}
              </p>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-muted-foreground">
                <span>سازنده: {detail.project.createdByName ?? "—"}</span>
                <span className="hidden sm:inline" aria-hidden>
                  ·
                </span>
                <span>
                  {done} از {total} کار انجام شده
                </span>
                <span className="hidden md:inline" aria-hidden>
                  ·
                </span>
                <span className="hidden md:inline">
                  آخرین به‌روزرسانی: {formatDate(detail.project.updatedAt)}
                </span>
                <span
                  className="inline-flex h-1.5 w-16 overflow-hidden rounded-full bg-muted"
                  aria-hidden
                >
                  <span
                    className="block h-full rounded-full bg-emerald-500"
                    style={{ width: `${percent}%` }}
                  />
                </span>
                <span className="hidden items-center gap-1 sm:flex">
                  {detail.people.slice(0, 4).map((person) => (
                    <PersonAvatar
                      key={person.id}
                      name={person.name}
                      className="size-4 text-[8px]"
                    />
                  ))}
                  <span>{detail.project.memberCount} عضو</span>
                </span>
              </div>
            </div>
          </div>

          <Link
            href={`/${orgSlug}/tasks?project=${detail.project.id}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "h-8",
            )}
          >
            <ListTodoIcon className="size-3.5" />
            کارهای من
          </Link>
        </div>
      </header>

      {detail.project.status === "archived" ? (
        <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
          این پروژه بایگانی شده است.
          {detail.canManage
            ? " برای مدیریت کامل، از بخش «جزئیات پروژه» آن را از بایگانی خارج کنید."
            : ""}
        </p>
      ) : null}

      {!detail.workflowAvailable ? (
        <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
          برای ستون‌های سفارشی، انتساب تیمی و زمان‌سنج، مهاجرت
          {" "}
          <code>20261203170000_project_workflow_analytics.sql</code>
          {" "}
          را اعمال کنید.
        </p>
      ) : null}
      {!detail.unreadActivityAvailable ? (
        <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
          نشانگر فعالیت‌های جدید پس از اعمال مهاجرت{" "}
          <code>20261203200000_project_activity_analytics.sql</code> فعال می‌شود.
        </p>
      ) : null}

      <ProjectBoard
        projectId={detail.project.id}
        orgSlug={orgSlug}
        columns={detail.columns}
        tasks={detail.tasks}
        people={detail.assignablePeople}
        teams={detail.assignableTeams}
        defaultAssigneeId={defaultAssigneeId}
        todayIso={detail.todayIso}
        canManage={detail.canManage}
        viewerId={detail.viewerId}
        workflowAvailable={detail.workflowAvailable}
      />

      <details
        id="project-details"
        className="group overflow-hidden rounded-2xl border bg-card"
      >
        <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
          <UsersIcon className="size-4 text-muted-foreground" />
          <span className="text-xs font-semibold">جزئیات پروژه</span>
          <span className="hidden text-[10px] text-muted-foreground sm:inline">
            اعضا، پیشرفت و تنظیمات
          </span>
          <ChevronDownIcon className="ms-auto size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>

        <div className="grid gap-3 border-t p-3 lg:grid-cols-2">
          <MembersCard detail={detail} />
          <div className="space-y-3">
            <ProjectColumnsManager detail={detail} />
            <ProgressSummary
              done={done}
              open={open}
              total={total}
              members={detail.project.memberCount}
            />
            <ProjectSettingsCard detail={detail} />
          </div>
        </div>
      </details>
    </div>
  );
}
