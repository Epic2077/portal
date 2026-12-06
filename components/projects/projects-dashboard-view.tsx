import Link from "next/link";
import {
  ArchiveIcon,
  BriefcaseIcon,
  CheckCircle2Icon,
  FilterIcon,
  ListTodoIcon,
  PlusIcon,
  SearchIcon,
  UsersIcon,
} from "lucide-react";

import { FilterPanel } from "@/components/projects/adaptive-section";
import { PersonAvatar } from "@/components/projects/project-badges";
import { ProjectTimerPanel } from "@/components/projects/project-timer-panel";
import { StatsDisclosure } from "@/components/projects/stats-disclosure";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProjectsDashboardData } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});

function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground sm:text-[11px]">
          {label}
        </span>
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-lg sm:size-7",
            tone,
          )}
        >
          {icon}
        </span>
      </div>
      <p className="mt-1 text-xl font-bold tabular-nums sm:mt-2 sm:text-2xl">
        {value}
      </p>
      <p className="mt-0.5 hidden text-[10px] text-muted-foreground sm:block">
        {hint}
      </p>
    </div>
  );
}

function ProjectCard({
  project,
  orgSlug,
}: {
  project: ProjectsDashboardData["projects"][number];
  orgSlug: string;
}) {
  const progress =
    project.taskTotal > 0
      ? Math.round((project.taskDone / project.taskTotal) * 100)
      : 0;

  return (
    <Link
      href={`/${orgSlug}/projects/${project.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
    >
      <span
        className="absolute inset-x-0 top-0 h-1"
        style={{ backgroundColor: project.color }}
      />

      <div className="flex items-start gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-xl text-xl"
          style={{
            backgroundColor: `${project.color}1f`,
            color: project.color,
          }}
        >
          {project.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold">{project.name}</h3>
            {project.status === "archived" ? (
              <Badge
                variant="outline"
                className="h-auto px-1.5 py-0 text-[9px] text-muted-foreground"
              >
                بایگانی
              </Badge>
            ) : null}
          </div>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {project.createdByName ? `سازنده: ${project.createdByName}` : "—"}
          </p>
        </div>
      </div>

      <p className="mt-2 line-clamp-2 min-h-8 text-[11px] leading-5 text-muted-foreground">
        {project.description || "بدون توضیح"}
      </p>

      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <CheckCircle2Icon className="size-3" />
            {project.taskDone}/{project.taskTotal} کار
          </span>
          <span>{progress}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-emerald-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
        <span className="flex items-center gap-1">
          <span className="flex -space-x-1 space-x-reverse">
            {project.people.map((person) => (
              <PersonAvatar key={person.id} name={person.fullName} />
            ))}
          </span>
          {project.memberCount > project.people.length ? (
            <span className="text-[9px] text-muted-foreground">
              +{project.memberCount - project.people.length}
            </span>
          ) : null}
          {project.teamNames.length > 0 ? (
            <span className="ms-1 flex flex-wrap gap-1">
              {project.teamNames.slice(0, 2).map((team) => (
                <span
                  key={team}
                  className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground"
                >
                  {team}
                </span>
              ))}
              {project.teamNames.length > 2 ? (
                <span className="text-[9px] text-muted-foreground">
                  +{project.teamNames.length - 2}
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
        <span className="text-[9px] text-muted-foreground">
          {formatDate(project.updatedAt)}
        </span>
      </div>
    </Link>
  );
}

export function ProjectsDashboardView({
  data,
  orgSlug,
}: {
  data: ProjectsDashboardData;
  orgSlug: string;
}) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <BriefcaseIcon className="size-5 text-primary" />
            پروژه‌ها
          </h1>
          <p className="mt-1 hidden max-w-2xl text-xs leading-6 text-muted-foreground sm:block">
            کارهای تیم را در یک جا ببینید؛ پروژه بسازید، تیم یا افراد را اضافه
            کنید و کارهای هر پروژه را با فیلترهای ساده دنبال کنید.
          </p>
        </div>
        <Link
          href={`/${orgSlug}/projects/new`}
          className={cn(buttonVariants())}
        >
          <PlusIcon className="size-3.5" />
          پروژه جدید
        </Link>
      </header>

      {!data.available ? (
        <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center">
          <BriefcaseIcon className="mx-auto size-8 text-muted-foreground" />
          <h2 className="mt-3 text-sm font-semibold">
            جدول پروژه‌ها هنوز ساخته نشده است
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            مهاجرت <code>20261203150000_projects_core.sql</code> را اعمال کنید.
          </p>
        </div>
      ) : (
        <>
          <ProjectTimerPanel
            timerAvailable={data.timerAvailable}
            timerProjects={data.timerProjects}
            activeTimer={data.activeTimer}
          />

          <StatsDisclosure>
          <section className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
            <StatCard
              label="پروژه‌های فعال"
              value={data.stats.active}
              hint="در دسترس شما"
              icon={<BriefcaseIcon className="size-3.5" />}
              tone="bg-primary/10 text-primary"
            />
            <StatCard
              label="ساخته‌شده توسط من"
              value={data.stats.owned}
              hint="پروژه‌هایی که مدیریت می‌کنید"
              icon={<UsersIcon className="size-3.5" />}
              tone="bg-sky-100 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
            />
            <StatCard
              label="کارهای باز من"
              value={data.stats.openTasks}
              hint="کارهایی که به شما سپرده شده"
              icon={<ListTodoIcon className="size-3.5" />}
              tone="bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
            />
            <StatCard
              label="بایگانی"
              value={data.stats.archived}
              hint="پروژه‌های پایان‌یافته"
              icon={<ArchiveIcon className="size-3.5" />}
              tone="bg-muted text-muted-foreground"
            />
          </section>
          </StatsDisclosure>

          <FilterPanel
            activeCount={
              (data.filters.q ? 1 : 0) +
              (data.filters.scope !== "visible" ? 1 : 0) +
              (data.filters.status !== "active" ? 1 : 0)
            }
          >
          <form
            method="get"
            action={`/${orgSlug}/projects`}
            className="flex flex-wrap items-end gap-2"
          >
            <label className="min-w-48 flex-1 space-y-1 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <SearchIcon className="size-3" />
                جستجو
              </span>
              <Input
                name="q"
                defaultValue={data.filters.q}
                placeholder="نام یا توضیح پروژه…"
                className="h-8"
              />
            </label>

            <label className="space-y-1 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <FilterIcon className="size-3" />
                دامنه
              </span>
              <select
                name="scope"
                defaultValue={data.filters.scope}
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="visible">همه قابل مشاهده</option>
                <option value="member">عضو آن هستم</option>
                <option value="owner">ساخته‌شده توسط من</option>
              </select>
            </label>

            <label className="space-y-1 text-[10px] text-muted-foreground">
              <span>وضعیت</span>
              <select
                name="status"
                defaultValue={data.filters.status}
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="active">فعال</option>
                <option value="archived">بایگانی</option>
                <option value="all">همه</option>
              </select>
            </label>

            <Button type="submit" size="sm" className="h-8">
              اعمال فیلتر
            </Button>
            <Link
              href={`/${orgSlug}/projects`}
              className="pb-1.5 text-[10px] text-muted-foreground hover:text-foreground"
            >
              پاک کردن
            </Link>
          </form>
          </FilterPanel>

          {data.projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-muted/20 p-10 text-center">
              <BriefcaseIcon className="mx-auto size-8 text-muted-foreground" />
              <h2 className="mt-3 text-sm font-semibold">
                پروژه‌ای با این فیلترها پیدا نشد
              </h2>
              <p className="mt-1 text-[11px] text-muted-foreground">
                فیلترها را پاک کنید یا یک پروژه جدید بسازید.
              </p>
              <Link
                href={`/${orgSlug}/projects/new`}
                className={cn(buttonVariants(), "mt-4")}
              >
                <PlusIcon className="size-3.5" />
                ساخت پروژه
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {data.projects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  orgSlug={orgSlug}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
