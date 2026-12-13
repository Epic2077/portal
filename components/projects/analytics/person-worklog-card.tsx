import { ProjectActivityPerson } from "@/lib/projects/types";
import { PersonAvatar } from "../project-badges";
import { CheckCircle2Icon, TimerIcon } from "lucide-react";
import Link from "next/link";
import { dateFormatter } from "../projectTask/formatters";
import { cn } from "cn";
import { formatDuration } from "@/lib/analytics/analytics";

export default function PersonWorklogCard({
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
                      {dateFormatter.format(new Date(task.completedAt))}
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
                    entry.active && "border-emerald-400/50 bg-emerald-500/5",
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
                        {dateFormatter.format(new Date(entry.startedAt))}
                        {" – "}
                        {entry.stoppedAt
                          ? dateFormatter.format(new Date(entry.stoppedAt))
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
            همه فعالیت‌های این نفر (
            {person.events.length.toLocaleString("fa-IR")})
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
                  {dateFormatter.format(new Date(event.occurredAt))}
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
