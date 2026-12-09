import {
  ActivityIcon,
  ArrowRightLeftIcon,
  CalendarClockIcon,
  FlagIcon,
  TimerIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";

import {
  PROJECT_TASK_STATUS_LABELS,
  type ProjectTaskActivityItem,
} from "@/lib/projects/types";

import { dateFormatter } from "./formatters";

const EVENT_LABELS: Record<string, string> = {
  task_created: "کار را ایجاد کرد",
  task_backfilled: "کار را به سامانه افزود",
  task_deleted: "کار را حذف کرد",
  task_updated: "جزئیات کار را ویرایش کرد",
  priority_changed: "اولویت کار را تغییر داد",
  assignee_changed: "مسئول کار را تغییر داد",
  assignee_added: "همکار را به کار افزود",
  assignee_removed: "همکار را از کار برداشت",
  deadline_changed: "مهلت کار را تغییر داد",
  timer_started: "زمان‌سنج کار را شروع کرد",
  timer_stopped: "زمان‌سنج کار را متوقف کرد",
  attachment_removed: "یک پیوست را حذف کرد",
  comment_added: "نظر ثبت کرد",
};

const EVENT_ICONS: Record<string, LucideIcon> = {
  task_created: ActivityIcon,
  task_backfilled: ActivityIcon,
  task_moved: ArrowRightLeftIcon,
  priority_changed: FlagIcon,
  assignee_changed: UsersIcon,
  assignee_added: UsersIcon,
  assignee_removed: UsersIcon,
  deadline_changed: CalendarClockIcon,
  timer_started: TimerIcon,
  timer_stopped: TimerIcon,
};

function activityDescription(event: ProjectTaskActivityItem): string {
  if (event.eventType === "task_moved") {
    const from =
      event.fromColumnName ??
      (event.fromStatus ? PROJECT_TASK_STATUS_LABELS[event.fromStatus] : null);
    const to =
      event.toColumnName ??
      (event.toStatus ? PROJECT_TASK_STATUS_LABELS[event.toStatus] : null);
    return from && to
      ? `کار را از «${from}» به «${to}» منتقل کرد`
      : "وضعیت یا ستون کار را تغییر داد";
  }

  return EVENT_LABELS[event.eventType] ?? "تغییری در کار ثبت کرد";
}

export function EventRow({ event }: { event: ProjectTaskActivityItem }) {
  const Icon = EVENT_ICONS[event.eventType] ?? ActivityIcon;

  return (
    <li className="flex items-start gap-2 ps-1 text-[10px] leading-5 text-muted-foreground">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted/60">
        <Icon className="size-2.5" />
      </span>
      <p className="min-w-0 flex-1">
        <span className="font-medium text-foreground">{event.actorName}</span>{" "}
        {activityDescription(event)}
        {" · "}
        <time dateTime={event.occurredAt} className="text-[9px]">
          {dateFormatter.format(new Date(event.occurredAt))}
        </time>
      </p>
    </li>
  );
}
