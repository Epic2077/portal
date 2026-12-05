"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3Icon, Loader2Icon, PlayIcon, SquareIcon } from "lucide-react";
import { toast } from "sonner";

import {
  startProjectTaskTimer,
  stopProjectTaskTimer,
} from "@/lib/projects/actions";
import { formatProjectDuration } from "@/lib/projects/format-duration";
import { cn } from "@/lib/utils";

const persianNumber = new Intl.NumberFormat("fa-IR");
const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});
const timeFormatter = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tehran",
});

function deadlineTimestamp(dueDate: string, dueTime: string | null): number {
  const time = dueTime
    ? dueTime.length === 5
      ? `${dueTime}:00`
      : dueTime
    : "23:59:59";
  return Date.parse(`${dueDate}T${time}+03:30`);
}

function formatRemaining(milliseconds: number): string {
  if (milliseconds <= 0) return "مهلت تمام شده";

  const totalMinutes = Math.ceil(milliseconds / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${persianNumber.format(days)} روز مانده`;
  if (hours > 0) {
    return `${persianNumber.format(hours)} ساعت و ${persianNumber.format(minutes)} دقیقه مانده`;
  }
  if (minutes > 0) return `${persianNumber.format(minutes)} دقیقه مانده`;
  return "کمتر از یک دقیقه مانده";
}

export function TaskDeadlineBadge({
  dueDate,
  dueTime,
  todayIso,
}: {
  dueDate: string | null;
  dueTime: string | null;
  todayIso: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const initialTick = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(interval);
    };
  }, []);

  if (!dueDate) return null;

  const deadline = deadlineTimestamp(dueDate, dueTime);
  const isOverdue = now === null ? dueDate < todayIso : now >= deadline;
  const isToday = dueDate === todayIso;
  const referenceNow =
    now ?? Date.parse(`${todayIso}T12:00:00+03:30`);
  const isSoon =
    dueDate > todayIso && deadline <= referenceNow + 3 * 86_400_000;
  const dateLabel = isToday
    ? "امروز"
    : dateFormatter.format(new Date(`${dueDate}T00:00:00+03:30`));

  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-center gap-x-1 gap-y-0.5",
        isOverdue
          ? "text-rose-600 dark:text-rose-300"
          : isToday || isSoon
            ? "text-amber-700 dark:text-amber-300"
            : "text-muted-foreground",
      )}
    >
      <Clock3Icon className="size-3" />
      {isOverdue ? "عقب‌افتاده · " : ""}
      {dateLabel}
      {dueTime ? `، ${timeFormatter.format(new Date(deadline))}` : ""}
      {now !== null ? (
        <span className="font-medium tabular-nums">
          · {formatRemaining(deadline - now)}
        </span>
      ) : null}
    </span>
  );
}

export function TaskTimerControl({
  taskId,
  trackedSeconds,
  activeTimerStartedAt,
  done,
}: {
  taskId: string;
  trackedSeconds: number;
  activeTimerStartedAt: string | null;
  done: boolean;
}) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [override, setOverride] = useState<{
    baseTrackedSeconds: number;
    baseStartedAt: string | null;
    startedAt: string | null;
    elapsedDelta: number;
  } | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const initialTick = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(interval);
    };
  }, []);

  const currentOverride =
    override &&
    override.baseTrackedSeconds === trackedSeconds &&
    override.baseStartedAt === activeTimerStartedAt
      ? override
      : null;
  const startedAt = currentOverride
    ? currentOverride.startedAt
    : activeTimerStartedAt;
  const runningSince = startedAt ? Date.parse(startedAt) : null;
  const elapsedSeconds =
    trackedSeconds +
    (currentOverride?.elapsedDelta ?? 0) +
    (runningSince !== null && now !== null
      ? Math.max(0, Math.floor((now - runningSince) / 1000))
      : 0);

  async function toggleTimer() {
    setPending(true);
    try {
      if (startedAt) {
        const result = await stopProjectTaskTimer(taskId);
        const stoppedSeconds = result.elapsedSeconds;
        if (result.error || stoppedSeconds === undefined) {
          throw new Error(result.error ?? "توقف زمان‌سنج ناموفق بود.");
        }
        setOverride({
          baseTrackedSeconds: trackedSeconds,
          baseStartedAt: activeTimerStartedAt,
          startedAt: null,
          elapsedDelta: stoppedSeconds,
        });
        toast.success("زمان‌سنج متوقف شد.");
      } else {
        const result = await startProjectTaskTimer(taskId);
        if (result.error || !result.startedAt) {
          throw new Error(result.error ?? "شروع زمان‌سنج ناموفق بود.");
        }
        setOverride({
          baseTrackedSeconds: trackedSeconds,
          baseStartedAt: activeTimerStartedAt,
          startedAt: result.startedAt,
          elapsedDelta: 0,
        });
        toast.success("زمان‌سنج شروع شد.");
      }
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "به‌روزرسانی زمان‌سنج ممکن نشد.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={toggleTimer}
        disabled={pending || (done && !startedAt)}
        aria-label={startedAt ? "توقف زمان‌سنج" : "شروع زمان‌سنج"}
        className={cn(
          "inline-flex h-6 items-center gap-1 rounded-md border px-1.5 text-[9px] transition-colors",
          startedAt
            ? "border-primary/40 bg-primary/5 text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
          (pending || (done && !startedAt)) && "cursor-not-allowed opacity-50",
        )}
      >
        {pending ? (
          <Loader2Icon className="size-3 animate-spin" />
        ) : startedAt ? (
          <SquareIcon className="size-2.5 fill-current" />
        ) : (
          <PlayIcon className="size-2.5" />
        )}
        {startedAt ? "توقف" : "شروع"}
      </button>
      <span
        className={cn(
          "text-[9px] tabular-nums",
          startedAt ? "font-semibold text-primary" : "text-muted-foreground",
        )}
        aria-label="زمان ثبت‌شده"
      >
        {formatProjectDuration(elapsedSeconds)}
      </span>
    </span>
  );
}
