import Link from "next/link";
import {
  ActivityIcon,
  ArrowUpRightIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  Clock3Icon,
  MessageSquareTextIcon,
  PrinterIcon,
  TargetIcon,
  TimerIcon,
  UsersIcon,
} from "lucide-react";

import { ShamsiDatePicker } from "@/components/shared/shamsi-date-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { HrDailyReportView } from "@/components/projects/hr-daily-report-view";
import { JobsNavigation } from "@/components/projects/jobs-navigation";
import { PersonAvatar } from "@/components/projects/project-badges";
import {
  getProjectActivityMemberFilterValue,
  groupProjectActivityByPerson,
} from "@/lib/projects/analytics";
import type {
  ProjectActivityAnalyticsData,
  ProjectActivityPerson,
} from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const dateTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) {
    return `${hours.toLocaleString("fa-IR")} ساعت و ${minutes.toLocaleString("fa-IR")} دقیقه`;
  }
  if (minutes > 0) {
    return `${minutes.toLocaleString("fa-IR")} دقیقه`;
  }
  return `${remainder.toLocaleString("fa-IR")} ثانیه`;
}

function createReportHref(orgSlug: string, data: ProjectActivityAnalyticsData) {
  const query = new URLSearchParams({
    period: data.filters.period,
    date: data.filters.date,
    scope: data.filters.scope,
    member: getProjectActivityMemberFilterValue(
      data.selectedMemberId,
      data.viewerId,
    ),
  });
  return `/${orgSlug}/tasks/analytics/print?${query.toString()}`;
}

function PersonWorklogCard({
  person,
  orgSlug,
}: {
  person: ProjectActivityPerson;
  orgSlug: string;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/20 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <PersonAvatar
            name={person.fullName}
            className="size-7 text-[10px]"
          />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold">
              {person.fullName}
            </p>
            <p className="truncate text-[9px] text-muted-foreground">
              {person.department ?? "بدون تیم"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[9px] font-medium tabular-nums text-amber-700 dark:text-amber-300">
            {formatDuration(person.trackedSeconds)}
          </span>
          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
            {person.completedTasks.length.toLocaleString("fa-IR")} کار
          </span>
        </div>
      </header>

      <div className="grid gap-3 p-3 sm:grid-cols-2">
        <section className="min-w-0 space-y-1.5">
          <h3 className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
            <CheckCircle2Icon className="size-3.5 text-emerald-500" />
            کارهای انجام‌شده
          </h3>
          {person.completedTasks.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-muted/20 px-2 py-4 text-center text-[9px] text-muted-foreground">
              در این بازه کاری به پایان نرسیده است.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {person.completedTasks.map((task) => (
                <li
                  key={task.eventId}
                  className="flex items-start gap-1.5 rounded-lg border bg-background/60 px-2 py-1.5"
                >
                  <CheckCircle2Icon className="mt-0.5 size-3 shrink-0 text-emerald-500" />
                  <div className="min-w-0 flex-1">
                    {task.projectId && task.taskId ? (
                      <Link
                        href={`/${orgSlug}/projects/${task.projectId}/tasks/${task.taskId}`}
                        className="block truncate text-[10px] font-medium text-primary hover:underline"
                      >
                        {task.taskTitle}
                      </Link>
                    ) : (
                      <span className="block truncate text-[10px] font-medium">
                        {task.taskTitle}
                      </span>
                    )}
                    <p className="truncate text-[9px] text-muted-foreground">
                      {task.projectName ?? "پروژه حذف‌شده"} · پایان{" "}
                      {dateTimeFormatter.format(new Date(task.completedAt))}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[8px] tabular-nums text-muted-foreground">
                    {task.trackedSeconds > 0
                      ? formatDuration(task.trackedSeconds)
                      : "بدون زمان"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="min-w-0 space-y-1.5">
          <h3 className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
            <TimerIcon className="size-3.5 text-sky-500" />
            بازه‌های زمان
          </h3>
          {person.timeEntries.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-muted/20 px-2 py-4 text-center text-[9px] text-muted-foreground">
              زمانی ثبت نشده است.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {person.timeEntries.map((entry) => (
                <li
                  key={entry.id}
                  className={cn(
                    "rounded-lg border bg-background/60 px-2 py-1.5",
                    entry.active &&
                      "border-emerald-400/50 bg-emerald-500/5",
                  )}
                >
                  <div className="flex items-start gap-1.5">
                    <div className="min-w-0 flex-1">
                      {entry.projectId ? (
                        <Link
                          href={`/${orgSlug}/projects/${entry.projectId}/tasks/${entry.taskId}`}
                          className="block truncate text-[10px] font-medium text-primary hover:underline"
                        >
                          {entry.taskTitle}
                        </Link>
                      ) : (
                        <span className="block truncate text-[10px] font-medium">
                          {entry.taskTitle}
                        </span>
                      )}
                      <p className="truncate text-[9px] text-muted-foreground">
                        {entry.projectName ?? "پروژه حذف‌شده"}
                      </p>
                      <p className="text-[9px] text-muted-foreground">
                        {dateTimeFormatter.format(new Date(entry.startedAt))}
                        {" – "}
                        {entry.stoppedAt
                          ? dateTimeFormatter.format(new Date(entry.stoppedAt))
                          : "در حال اجرا"}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-1.5 py-0.5 text-[8px] tabular-nums",
                        entry.active
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {entry.active
                        ? "در حال انجام"
                        : formatDuration(entry.seconds)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {person.events.length > 0 ? (
        <details className="border-t px-3 py-2">
          <summary className="cursor-pointer list-none text-[9px] text-muted-foreground">
            همه فعالیت‌های این نفر ({person.events.length.toLocaleString("fa-IR")})
          </summary>
          <ol className="mt-2 space-y-1.5">
            {person.events.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[9px] text-muted-foreground"
              >
                <span className="font-medium text-foreground">
                  {event.action}
                </span>
                {event.taskTitle ? <span>· {event.taskTitle}</span> : null}
                {event.projectName ? <span>· {event.projectName}</span> : null}
                <time
                  dateTime={event.occurredAt}
                  className="ms-auto tabular-nums"
                >
                  {dateTimeFormatter.format(new Date(event.occurredAt))}
                </time>
                {event.details ? (
                  <p className="w-full whitespace-pre-wrap break-words">
                    {event.details}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </article>
  );
}

export function JobsAnalyticsView({
  data,
  orgSlug,
}: {
  data: ProjectActivityAnalyticsData;
  orgSlug: string;
}) {
  const path = `/${orgSlug}/analytics`;
  const reportHref = createReportHref(orgSlug, data);
  const memberFilterValue = getProjectActivityMemberFilterValue(
    data.selectedMemberId,
    data.viewerId,
  );
  const people = groupProjectActivityByPerson({
    events: data.events,
    timeEntries: data.timeEntries,
    visiblePeople: data.visiblePeople,
    selectedMemberId: data.selectedMemberId,
  });
  const summaryCards = [
    {
      label: "فعالیت‌های ثبت‌شده",
      value: data.summary.eventCount,
      icon: <ActivityIcon className="size-4" />,
      tone: "bg-sky-100 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300",
    },
    {
      label: "نظرها و پیام‌ها",
      value: data.summary.commentCount,
      icon: <MessageSquareTextIcon className="size-4" />,
      tone: "bg-violet-100 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300",
    },
    {
      label: "کارهای تکمیل‌شده",
      value: data.summary.completedTaskCount,
      icon: <CheckCircle2Icon className="size-4" />,
      tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
    },
    {
      label: "زمان ثبت‌شده",
      value: formatDuration(data.summary.trackedSeconds),
      icon: <Clock3Icon className="size-4" />,
      tone: "bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300",
    },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <TargetIcon className="size-5 text-primary" />
            تحلیل کارها
          </h1>
          <p className="mt-1 text-[10px] text-muted-foreground sm:text-xs">
            {data.filters.period === "daily"
              ? "گزارش روزانه منابع انسانی: زمان هر پروژه و کار، وضعیت ستون و مهلت‌های ازدست‌رفته."
              : "روزنگار خودکار هر نفر: کارهای انجام‌شده، گفتگوها و زمان ثبت‌شده در بازه انتخابی."}
          </p>
        </div>
        <Link
          href={`/${orgSlug}/projects`}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          بازگشت به پروژه‌ها
        </Link>
      </header>

      <JobsNavigation orgSlug={orgSlug} active="analytics" />

      <section className="rounded-2xl border bg-card p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold">بازه گزارش</h2>
            <p className="mt-0.5 text-[9px] text-muted-foreground">
              هفته از شنبه تا جمعه محاسبه می‌شود؛ همه زمان‌ها به وقت تهران است.
            </p>
          </div>
          <span className="rounded-full bg-muted px-2.5 py-1 text-[9px] text-muted-foreground">
            {data.range.label}
          </span>
        </div>

        <form
          method="get"
          action={path}
          className="flex flex-wrap items-end gap-2.5"
        >
          <input type="hidden" name="view" value="analytics" />
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalendarDaysIcon className="size-3" />
              بازه
            </span>
            <select
              name="period"
              key={data.filters.period}
              defaultValue={data.filters.period}
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="daily">روزانه</option>
              <option value="weekly">هفتگی</option>
              <option value="monthly">ماهانه</option>
            </select>
          </label>

          <div className="min-w-52 flex-1">
            <ShamsiDatePicker
              key={data.filters.date}
              name="date"
              label="انتخاب تاریخ"
              defaultIso={data.filters.date}
            />
          </div>

          {data.canUseTeamScope || data.canUseAllScope ? (
            <label className="space-y-1 text-[10px] text-muted-foreground">
              <span>نمایش</span>
              <select
                name="scope"
                key={data.filters.scope}
                defaultValue={data.filters.scope}
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="me">فعالیت‌های من</option>
                {data.canUseTeamScope ? (
                  <option value="team">فعالیت‌های تیم من</option>
                ) : null}
                {data.canUseAllScope ? (
                  <option value="all">همه فعالیت‌ها</option>
                ) : null}
              </select>
            </label>
          ) : null}

          {data.visiblePeople.length > 1 ? (
            <label className="space-y-1 text-[10px] text-muted-foreground">
              <span>فرد</span>
              <select
                name="member"
                key={`${data.filters.scope}:${memberFilterValue}`}
                defaultValue={memberFilterValue}
                className="h-8 max-w-52 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="me">گزارش من</option>
                <option value="all">همه افراد</option>
                {data.visiblePeople
                  .filter((person) => person.id !== data.viewerId)
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.fullName}
                      {person.department ? ` — ${person.department}` : ""}
                    </option>
                  ))}
              </select>
            </label>
          ) : null}

          <Button type="submit" size="sm" className="h-8">
            نمایش گزارش
          </Button>
          <Link
            href={`${path}?${new URLSearchParams({
              view: "analytics",
              period: "daily",
              scope: data.filters.scope,
              member: memberFilterValue,
            }).toString()}`}
            className="pb-1.5 text-[10px] text-muted-foreground hover:text-foreground"
          >
            امروز
          </Link>
          {data.available ? (
            <Link
              href={reportHref}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-8 gap-1.5",
              )}
            >
              <PrinterIcon className="size-3.5" />
              چاپ / ذخیره PDF
            </Link>
          ) : null}
        </form>
      </section>

      {!data.available ? (
        <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center">
          <ActivityIcon className="mx-auto size-8 text-muted-foreground" />
          <h2 className="mt-3 text-sm font-semibold">گزارش فعالیت در دسترس نیست</h2>
          <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
            برای ثبت تاریخچه فعالیت و زمان‌سنج‌ها، مهاجرت{" "}
            <code>20261203170000_project_workflow_analytics.sql</code> را اعمال
            کنید.
          </p>
        </div>
      ) : (
        <>
          {!data.eventsAvailable || !data.timersAvailable ? (
            <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] leading-5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
              {!data.eventsAvailable ? (
                <p>
                  تاریخچه رویدادها پس از اعمال مهاجرت{" "}
                  <code>20261203170000_project_workflow_analytics.sql</code>{" "}
                  در دسترس است.
                </p>
              ) : null}
              {!data.timersAvailable ? (
                <p>جدول زمان‌سنج‌ها برای این گزارش هنوز در دسترس نیست.</p>
              ) : null}
            </div>
          ) : null}

          {data.hr ? (
            <HrDailyReportView hr={data.hr} orgSlug={orgSlug} />
          ) : (
            <>
          <section className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            {summaryCards.map((card) => (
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
                  <span className="block truncate text-base font-bold tabular-nums sm:text-lg">
                    {typeof card.value === "number"
                      ? card.value.toLocaleString("fa-IR")
                      : card.value}
                  </span>
                  <span className="block truncate text-[9px] text-muted-foreground sm:text-[10px]">
                    {card.label}
                  </span>
                </span>
              </div>
            ))}
          </section>

          <section className="space-y-2">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 text-xs font-semibold">
                  <UsersIcon className="size-3.5 text-primary" />
                  روزنگار اعضا
                </h2>
                <p className="mt-0.5 text-[9px] text-muted-foreground">
                  کارهای انجام‌شده و زمان ثبت‌شده هر نفر؛ خودکار از رویدادها و
                  زمان‌سنج‌ها ساخته می‌شود.
                </p>
              </div>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[9px] tabular-nums text-muted-foreground">
                {people.length.toLocaleString("fa-IR")} نفر
              </span>
            </div>

            {people.length === 0 ? (
              <p className="rounded-2xl border border-dashed bg-muted/20 px-4 py-8 text-center text-[10px] text-muted-foreground">
                در این بازه فعالیتی برای نمایش در روزنگار ثبت نشده است.
              </p>
            ) : (
              <div className="grid gap-3 xl:grid-cols-2">
                {people.map((person) => (
                  <PersonWorklogCard
                    key={person.id}
                    person={person}
                    orgSlug={orgSlug}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-3 sm:px-4">
              <div>
                <h2 className="text-xs font-semibold">رویدادها و به‌روزرسانی‌ها</h2>
                <p className="mt-0.5 text-[9px] text-muted-foreground">
                  توضیحات، تغییرات ستون و اولویت، گفتگوها و فایل‌های هر کار.
                </p>
              </div>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[9px] tabular-nums text-muted-foreground">
                {data.events.length.toLocaleString("fa-IR")}
              </span>
            </header>
            {data.events.length === 0 ? (
              <p className="px-4 py-8 text-center text-[10px] text-muted-foreground">
                در این بازه فعالیتی ثبت نشده است.
              </p>
            ) : (
              <ol className="divide-y divide-border/70">
                {data.events.map((event) => (
                  <li key={event.id} className="px-3 py-3 sm:px-4">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {event.actorName}
                      </span>
                      <span>{event.action}</span>
                      <time
                        dateTime={event.occurredAt}
                        className="ms-auto"
                      >
                        {dateTimeFormatter.format(new Date(event.occurredAt))}
                      </time>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      {event.taskId && event.projectId ? (
                        <Link
                          href={`/${orgSlug}/projects/${event.projectId}/tasks/${event.taskId}`}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline"
                        >
                          {event.taskTitle ?? "کار"}
                          <ArrowUpRightIcon className="size-3" />
                        </Link>
                      ) : (
                        <span className="text-[10px] font-semibold">
                          {event.projectName ?? event.taskTitle ?? "فعالیت پروژه"}
                        </span>
                      )}
                      {event.projectName ? (
                        <span className="text-[9px] text-muted-foreground">
                          · {event.projectName}
                        </span>
                      ) : null}
                    </div>
                    {event.details ? (
                      <p className="mt-1.5 whitespace-pre-wrap break-words text-[10px] leading-5 text-muted-foreground">
                        {event.details}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
