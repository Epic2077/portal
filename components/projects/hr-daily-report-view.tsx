import Link from "next/link";
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  Clock3Icon,
  FolderKanbanIcon,
  TimerIcon,
  UsersIcon,
} from "lucide-react";

import { PersonAvatar } from "@/components/projects/project-badges";
import type {
  HrDailyReport,
  HrPersonReport,
  HrTaskRow,
  ProjectTaskStatus,
} from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const durationFormatter = new Intl.NumberFormat("fa-IR");
const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});
const timeFormatter = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tehran",
});
const dateTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

/** "۲ ساعت و ۳۰ دقیقه" — HR-friendly, not a stopwatch. */
export function formatWorkTime(seconds: number): string {
  const totalMinutes = Math.max(0, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return `${durationFormatter.format(hours)} ساعت و ${durationFormatter.format(minutes)} دقیقه`;
  }
  if (hours > 0) return `${durationFormatter.format(hours)} ساعت`;
  if (minutes > 0) return `${durationFormatter.format(minutes)} دقیقه`;
  return "بدون زمان";
}

function dueLabel(dueDate: string | null, dueTime: string | null): string {
  if (!dueDate) return "بدون مهلت";
  const date = dateFormatter.format(new Date(`${dueDate}T12:00:00Z`));
  return dueTime ? `${date} · ${dueTime.slice(0, 5)}` : date;
}

const STATUS_LABELS: Record<ProjectTaskStatus, string> = {
  todo: "انجام نشده",
  doing: "در حال انجام",
  done: "انجام شد",
};

const STATUS_TONES: Record<ProjectTaskStatus, string> = {
  todo: "border-rose-300/60 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300",
  doing:
    "border-sky-300/60 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-300",
  done: "border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300",
};

export function TaskStateBadge({
  status,
  overdue,
}: {
  status: ProjectTaskStatus;
  overdue: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 text-[9px] font-medium",
        overdue ? STATUS_TONES.todo : STATUS_TONES[status],
      )}
    >
      {overdue ? "انجام نشد" : STATUS_LABELS[status]}
    </span>
  );
}

function TaskRow({
  task,
  orgSlug,
  isoDate,
}: {
  task: HrTaskRow;
  orgSlug: string;
  isoDate: string;
}) {
  const linkable = Boolean(task.projectId && task.taskId);
  const daysLate =
    task.overdue && task.dueDate
      ? Math.max(
          0,
          Math.round(
            (Date.parse(`${isoDate}T00:00:00Z`) -
              Date.parse(`${task.dueDate}T00:00:00Z`)) /
              86_400_000,
          ),
        )
      : 0;
  const done = task.status === "done" || task.completedToday;
  const startedLabel = task.startedAt
    ? timeFormatter.format(new Date(task.startedAt))
    : null;
  const finishedLabel = task.finishedAt
    ? task.completedToday
      ? timeFormatter.format(new Date(task.finishedAt))
      : dateTimeFormatter.format(new Date(task.finishedAt))
    : null;

  return (
    <li
      className={cn(
        "rounded-xl border bg-background/60 px-2.5 py-2",
        task.overdue && "border-rose-300/70 bg-rose-50/40 dark:border-rose-400/30 dark:bg-rose-400/5",
        task.completedToday &&
          "border-emerald-300/60 bg-emerald-50/40 dark:border-emerald-400/25 dark:bg-emerald-400/5",
      )}
    >
      <div className="flex flex-wrap items-start gap-1.5">
        <div className="min-w-0 flex-1">
          {linkable ? (
            <Link
              href={`/${orgSlug}/projects/${task.projectId}/tasks/${task.taskId}`}
              className="inline-flex max-w-full items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              <span className="truncate">{task.title}</span>
              <ArrowUpRightIcon className="size-3 shrink-0" />
            </Link>
          ) : (
            <p className="truncate text-[11px] font-semibold">{task.title}</p>
          )}
          <p className="mt-0.5 truncate text-[9px] text-muted-foreground">
            {task.projectName} · ستون «{task.columnName}»
          </p>
        </div>
        <TaskStateBadge status={task.status} overdue={task.overdue} />
        <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] tabular-nums text-muted-foreground">
          {task.seconds > 0 ? formatWorkTime(task.seconds) : "بدون زمان"}
        </span>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9px] text-muted-foreground">
        {done ? (
          <>
            <span>
              شروع:{" "}
              <span className="font-medium text-foreground">
                {startedLabel ?? "ثبت نشده"}
              </span>
            </span>
            <span>·</span>
            <span>
              پایان:{" "}
              <span className="font-medium text-foreground">
                {finishedLabel ?? "—"}
              </span>
            </span>
          </>
        ) : (
          <>
            <span>
              زمان صرف‌شده:{" "}
              <span className="font-medium text-foreground">
                {formatWorkTime(task.seconds)}
              </span>
            </span>
            <span>·</span>
            <span>
              ایجاد:{" "}
              <span className="font-medium text-foreground">
                {task.createdAt
                  ? dateFormatter.format(new Date(task.createdAt))
                  : "—"}
              </span>
            </span>
          </>
        )}
        <span>·</span>
        <span
          className={cn(
            task.overdue && "font-medium text-rose-600 dark:text-rose-300",
          )}
        >
          مهلت: {dueLabel(task.dueDate, task.dueTime)}
        </span>
        {task.overdue ? (
          <span className="font-medium text-rose-600 dark:text-rose-300">
            · مهلت گذشته و انجام نشده ({durationFormatter.format(daysLate)}{" "}
            روز تأخیر)
          </span>
        ) : null}
        {task.completedToday ? (
          <span className="font-medium text-emerald-600 dark:text-emerald-400">
            · در این روز تکمیل شد
          </span>
        ) : null}
      </div>
    </li>
  );
}

function PersonCard({
  person,
  hr,
  orgSlug,
}: {
  person: HrPersonReport;
  hr: HrDailyReport;
  orgSlug: string;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/20 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <PersonAvatar name={person.fullName} className="size-7 text-[10px]" />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold">
              {person.fullName}
            </p>
            <p className="truncate text-[9px] text-muted-foreground">
              {person.department ?? "بدون تیم"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[9px] font-medium tabular-nums text-amber-700 dark:text-amber-300">
            {formatWorkTime(person.totalSeconds)}
          </span>
          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
            {durationFormatter.format(person.completedCount)} انجام‌شده
          </span>
          <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[9px] font-medium tabular-nums text-sky-700 dark:text-sky-300">
            {durationFormatter.format(person.inProgressCount)} در حال انجام
          </span>
          {person.missedDeadlines.length > 0 ? (
            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[9px] font-medium tabular-nums text-rose-700 dark:text-rose-300">
              {durationFormatter.format(person.missedDeadlines.length)} مهلت
              ازدست‌رفته
            </span>
          ) : null}
        </div>
      </header>

      <div className="space-y-3 p-3">
        {person.projectTimes.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {person.projectTimes.map((project) => (
              <span
                key={project.projectId ?? "none"}
                className="inline-flex items-center gap-1 rounded-lg border bg-muted/30 px-2 py-1 text-[9px]"
              >
                <FolderKanbanIcon className="size-3 text-muted-foreground" />
                <span className="font-medium">{project.projectName}</span>
                <span className="tabular-nums text-muted-foreground">
                  {formatWorkTime(project.seconds)}
                </span>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[9px] text-muted-foreground">
            زمانی روی پروژه‌ها ثبت نشده است.
          </p>
        )}

        <div className="space-y-1.5">
          <h3 className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
            <TimerIcon className="size-3.5 text-sky-500" />
            کارهای این روز
          </h3>
          {person.tasks.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-muted/20 px-2 py-4 text-center text-[9px] text-muted-foreground">
              در این روز کاری ثبت نشده است.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {person.tasks.map((task) => (
                <TaskRow
                  key={task.taskId}
                  task={task}
                  orgSlug={orgSlug}
                  isoDate={hr.isoDate}
                />
              ))}
            </ul>
          )}
        </div>

        {person.missedDeadlines.length > 0 ? (
          <div className="space-y-1.5">
            <h3 className="flex items-center gap-1 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
              <AlertTriangleIcon className="size-3.5" />
              مهلت‌های ازدست‌رفته (انجام نشده)
            </h3>
            <ul className="space-y-1.5">
              {person.missedDeadlines.map((task) => (
                <li
                  key={task.taskId}
                  className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-rose-300/60 bg-rose-50/40 px-2 py-1.5 text-[9px] dark:border-rose-400/25 dark:bg-rose-400/5"
                >
                  <span className="min-w-0 flex-1 truncate text-[10px] font-medium">
                    {task.title}
                  </span>
                  <span className="text-muted-foreground">
                    {task.projectName} · ستون «{task.columnName}»
                  </span>
                  <span className="font-medium text-rose-600 dark:text-rose-300">
                    مهلت {dateFormatter.format(new Date(`${task.dueDate}T12:00:00Z`))} ·{" "}
                    {durationFormatter.format(task.daysLate)} روز تأخیر
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function HrDailyReportView({
  hr,
  orgSlug,
}: {
  hr: HrDailyReport;
  orgSlug: string;
}) {
  const cards = [
    {
      label: "زمان کار ثبت‌شده",
      value: formatWorkTime(hr.totals.seconds),
      icon: <Clock3Icon className="size-4" />,
      tone: "bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300",
    },
    {
      label: "کارهای تکمیل‌شده",
      value: durationFormatter.format(hr.totals.completed),
      icon: <CheckCircle2Icon className="size-4" />,
      tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
    },
    {
      label: "در حال انجام",
      value: durationFormatter.format(hr.totals.inProgress),
      icon: <TimerIcon className="size-4" />,
      tone: "bg-sky-100 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300",
    },
    {
      label: "مهلت‌های ازدست‌رفته",
      value: durationFormatter.format(hr.totals.missed),
      icon: <AlertTriangleIcon className="size-4" />,
      tone: "bg-rose-100 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300",
    },
  ];

  return (
    <>
      <section className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="flex min-w-0 items-center gap-2 rounded-2xl border bg-card p-2.5 sm:gap-3 sm:p-3"
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-lg sm:size-8",
                card.tone,
              )}
            >
              {card.icon}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold tabular-nums sm:text-base">
                {card.value}
              </span>
              <span className="block truncate text-[9px] text-muted-foreground sm:text-[10px]">
                {card.label}
              </span>
            </span>
          </div>
        ))}
      </section>

      {hr.projectTotals.length > 0 ? (
        <section className="overflow-hidden rounded-2xl border bg-card">
          <header className="flex items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4">
            <div>
              <h2 className="flex items-center gap-1.5 text-xs font-semibold">
                <FolderKanbanIcon className="size-3.5 text-primary" />
                زمان به تفکیک پروژه
              </h2>
              <p className="mt-0.5 text-[9px] text-muted-foreground">
                مجموع زمان ثبت‌شده همه افراد در این روز.
              </p>
            </div>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[9px] tabular-nums text-muted-foreground">
              {durationFormatter.format(hr.totals.projects)} پروژه
            </span>
          </header>
          <table className="w-full text-[10px]">
            <thead className="bg-muted/40 text-[9px] text-muted-foreground">
              <tr>
                <th className="px-3 py-1.5 text-start font-medium">پروژه</th>
                <th className="px-3 py-1.5 text-start font-medium">زمان</th>
                <th className="w-1/3 px-3 py-1.5 text-start font-medium">
                  سهم
                </th>
              </tr>
            </thead>
            <tbody>
              {hr.projectTotals.map((project) => {
                const share =
                  hr.totals.seconds > 0
                    ? Math.round((project.seconds / hr.totals.seconds) * 100)
                    : 0;
                return (
                  <tr
                    key={project.projectId ?? "none"}
                    className="border-t"
                  >
                    <td className="px-3 py-1.5 font-medium">
                      {project.projectName}
                    </td>
                    <td className="px-3 py-1.5 tabular-nums text-muted-foreground">
                      {formatWorkTime(project.seconds)}
                    </td>
                    <td className="px-3 py-1.5">
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-muted">
                          <span
                            className="block h-full rounded-full bg-primary"
                            style={{ width: `${share}%` }}
                          />
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {durationFormatter.format(share)}٪
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-xs font-semibold">
              <UsersIcon className="size-3.5 text-primary" />
              گزارش روزانه افراد
            </h2>
            <p className="mt-0.5 text-[9px] text-muted-foreground">
              زمان هر پروژه و کار، وضعیت ستون و مهلت‌های ازدست‌رفته.
            </p>
          </div>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[9px] tabular-nums text-muted-foreground">
            {durationFormatter.format(hr.people.length)} نفر
          </span>
        </div>

        {hr.people.length === 0 ? (
          <p className="rounded-2xl border border-dashed bg-muted/20 px-4 py-8 text-center text-[10px] text-muted-foreground">
            در این روز زمانی ثبت نشده و مهلت ازدست‌رفته‌ای هم وجود ندارد.
          </p>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {hr.people.map((person) => (
              <PersonCard
                key={person.id}
                person={person}
                hr={hr}
                orgSlug={orgSlug}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
