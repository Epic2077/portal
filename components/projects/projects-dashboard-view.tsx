import Link from "next/link";
import {
  ArchiveIcon,
  BriefcaseIcon,
  FilterIcon,
  ListTodoIcon,
  PlusIcon,
  SearchIcon,
  UsersIcon,
} from "lucide-react";

import { FilterPanel } from "@/components/projects/adaptive-section";
import { ProjectTimerPanel } from "@/components/projects/project-timer-panel";
import { StatsDisclosure } from "@/components/projects/stats-disclosure";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProjectsDashboardData } from "@/lib/projects/types";
import { cn } from "@/lib/utils";
import StatCard from "./project-dashboard/stat-card";
import ProjectCard from "./project-dashboard/project-card";
import ProjectStats from "./project-dashboard/project-stats";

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

          {/* project stats */}

          <ProjectStats data={data} />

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
