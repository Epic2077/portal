import Link from "next/link";
import {
  ArrowUpRightIcon,
  CalendarDaysIcon,
} from "lucide-react";

import {
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/projects/project-badges";
import { TaskDeadlineBadge } from "@/components/projects/task-time-controls";
import type { ProjectTaskCollaborationData } from "@/lib/projects/types";

import { dateFormatter } from "./formatters";

export function TaskDetailsSidebar({
  data,
  orgSlug,
  isDialog,
}: {
  data: ProjectTaskCollaborationData;
  orgSlug: string;
  isDialog: boolean;
}) {
  return (
    <aside
      className={
        isDialog
          ? "order-2 max-h-36 space-y-2 overflow-y-auto lg:order-1 lg:max-h-none"
          : "space-y-3"
      }
    >
      <section className="rounded-2xl border bg-card p-3.5">
        <h2 className="text-[11px] font-semibold">جزئیات کار</h2>
        <dl className="mt-2 space-y-2 text-[10px]">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">وضعیت</dt>
            <dd>
              <TaskStatusBadge status={data.task.status} />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">اولویت</dt>
            <dd>
              <PriorityBadge priority={data.task.priority} />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">ستون</dt>
            <dd className="truncate font-medium">{data.task.columnName}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-1 text-muted-foreground">
              <CalendarDaysIcon className="size-3" />
              مهلت
            </dt>
            <dd>
              {data.task.dueDate ? (
                <TaskDeadlineBadge
                  dueDate={data.task.dueDate}
                  dueTime={data.task.dueTime}
                  todayIso={data.todayIso}
                />
              ) : (
                <span className="text-muted-foreground">ندارد</span>
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">ثبت‌کننده</dt>
            <dd className="truncate font-medium">
              {data.task.createdByName}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">ایجاد</dt>
            <dd className="text-muted-foreground">
              {dateFormatter.format(new Date(data.task.createdAt))}
            </dd>
          </div>
        </dl>

        <Link
          href={`/${orgSlug}/projects/${data.project.id}`}
          className="mt-3 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[10px] transition-colors hover:bg-muted"
        >
          <span className="truncate">{data.project.name}</span>
          <ArrowUpRightIcon className="size-3 shrink-0 text-muted-foreground" />
        </Link>
      </section>

      <section className="rounded-2xl border bg-card p-3.5 text-[10px] text-muted-foreground">
        <h2 className="text-[11px] font-semibold text-foreground">
          راهنمای گفتگو
        </h2>
        <ul className="mt-2 space-y-1.5 leading-5">
          <li>· پیام‌ها، پیوست‌ها و تغییرات کار در یک جریان دیده می‌شوند.</li>
          <li>· با «پیوست» فایل را همراه همان پیام می‌فرستید.</li>
          <li>· با «اطلاع‌رسانی» همکاران را مطلع کنید.</li>
        </ul>
      </section>
    </aside>
  );
}
