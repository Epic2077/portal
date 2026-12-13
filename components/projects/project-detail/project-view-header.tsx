import { Badge } from "@/components/ui/badge";
import {
  ProjectDetail,
  ProjectTaskFilters,
} from "@/lib/projects/types";
import { cn, formatDateTime } from "@/lib/utils";
import { ChevronLeftIcon, ListTodoIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { PersonAvatar } from "../project-badges";
import { buttonVariants } from "@/components/ui/button";
import { createProjectTaskFilterParams } from "@/lib/projects/task-filters";

interface ProjectDetailHeaderProps {
  orgSlug: string;
  detail: ProjectDetail;
  filters: ProjectTaskFilters;
  done: number;
  total: number;
  percent: number;
}

export default function ProjectDetailHeader({
  orgSlug,
  detail,
  filters,
  total,
  percent,
  done,
}: ProjectDetailHeaderProps) {
  const taskParams = createProjectTaskFilterParams(filters);
  taskParams.set("project", detail.project.id);

  return (
    <header className="space-y-2.5 border-b pb-3">
      <nav className="flex items-center gap-1 text-[10px] text-muted-foreground">
        <Link
          href={`/${orgSlug}/projects`}
          className="transition-colors hover:text-foreground"
        >
          پروژه‌ها
        </Link>
        <ChevronLeftIcon className="size-3" aria-hidden />
        <span className="truncate text-foreground">{detail.project.name}</span>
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
                آخرین به‌روزرسانی: {formatDateTime(detail.project.updatedAt)}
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
          href={`/${orgSlug}/tasks?${taskParams.toString()}`}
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
  );
}
