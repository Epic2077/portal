import Link from "next/link";
import {
  ActivityIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  Clock3Icon,
  MessageSquareTextIcon,
  UsersIcon,
} from "lucide-react";

import { HrDailyReportView } from "@/components/projects/hr-daily-report-view";
import { JobsNavigation } from "@/components/projects/jobs-navigation";
import {
  getProjectActivityMemberFilterValue,
  groupProjectActivityByPerson,
} from "@/lib/projects/analytics";
import type { ProjectActivityAnalyticsData } from "@/lib/projects/types";
import { cn } from "@/lib/utils";
import PersonWorklogCard from "./analytics/person-worklog-card";
import AnalyticsHeader from "./analytics/analytics-header";
import AnalyticsFilter from "./analytics/analytics-filter";
import NotAvalableData from "../shared/not-available-data";
import { createReportHref, formatDuration } from "@/lib/analytics/analytics";
import { dateFormatter } from "./projectTask/formatters";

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
      <AnalyticsHeader data={data} orgSlug={orgSlug} />

      <JobsNavigation orgSlug={orgSlug} active="analytics" />

      <AnalyticsFilter
        data={data}
        path={path}
        memberFilterValue={memberFilterValue}
        reportHref={reportHref}
      />

      {!data.available ? (
        <NotAvalableData
          message="گزارش فعالیت در دسترس نیست"
          subMessage="برای ثبت تاریخچه فعالیت و زمان‌سنج‌ها، مهاجرت "
          code="20261203170000_project_workflow_analytics.sql"
        />
      ) : (
        <>
          {!data.eventsAvailable || !data.timersAvailable ? (
            <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] leading-5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
              {!data.eventsAvailable ? (
                <p>
                  تاریخچه رویدادها پس از اعمال مهاجرت{" "}
                  <code>20261203170000_project_workflow_analytics.sql</code> در
                  دسترس است.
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
                      کارهای انجام‌شده و زمان ثبت‌شده هر نفر؛ خودکار از رویدادها
                      و زمان‌سنج‌ها ساخته می‌شود.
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
                    <h2 className="text-xs font-semibold">
                      رویدادها و به‌روزرسانی‌ها
                    </h2>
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
                          <time dateTime={event.occurredAt} className="ms-auto">
                            {dateFormatter.format(new Date(event.occurredAt))}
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
                              {event.projectName ??
                                event.taskTitle ??
                                "فعالیت پروژه"}
                            </span>
                          )}
                          {event.projectName ? (
                            <span className="text-[9px] text-muted-foreground">
                              · {event.projectName}
                            </span>
                          ) : null}
                        </div>
                        {event.details ? (
                          <p className="mt-1.5 whitespace-pre-wrap wrap-break-words text-[10px] leading-5 text-muted-foreground">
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
