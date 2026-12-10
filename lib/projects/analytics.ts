import { getTodayIsoDate } from "@/components/shared/persian-calendar";
import type {
  HrDailyReport,
  HrMissedDeadline,
  HrPersonReport,
  HrProjectTime,
  HrTaskRow,
  ProjectActivityEvent,
  ProjectActivityFilters,
  ProjectActivityPeriod,
  ProjectActivityPerson,
  ProjectActivityPersonRef,
  ProjectActivityRange,
  ProjectActivityScope,
  ProjectActivityTimeEntry,
  ProjectTaskStatus,
} from "@/lib/projects/types";

type SearchValue = string | string[] | undefined;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function firstValue(value: SearchValue): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function addIsoDays(value: string, days: number): string {
  const parsed = new Date(`${value}T12:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

function utcTimestamp(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);
  return date.getTime();
}

function tehranStartOfDay(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  const targetAsUtc = utcTimestamp(year, month, day);
  let instant = targetAsUtc;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Map<string, number>(
      formatter
        .formatToParts(new Date(instant))
        .map((part): [string, number] => [
          part.type,
          Number(part.value),
        ]),
    );
    const yearPart = parts.get("year");
    const monthPart = parts.get("month");
    const dayPart = parts.get("day");
    const hourPart = parts.get("hour");
    const minutePart = parts.get("minute");
    const secondPart = parts.get("second");
    if (
      yearPart === undefined ||
      monthPart === undefined ||
      dayPart === undefined ||
      hourPart === undefined ||
      minutePart === undefined ||
      secondPart === undefined
    ) {
      throw new Error("Unable to compute the Tehran date boundary.");
    }

    const representedAsUtc = utcTimestamp(
      yearPart,
      monthPart,
      dayPart,
      hourPart,
      minutePart,
      secondPart,
    );
    const correction = targetAsUtc - representedAsUtc;
    if (correction === 0) break;
    instant += correction;
  }

  return new Date(instant).toISOString();
}

function formatIsoDate(value: string): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeZone: "Asia/Tehran",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function normalizeProjectActivityFilters(
  search: {
    period?: SearchValue;
    date?: SearchValue;
    scope?: SearchValue;
    member?: SearchValue;
  },
  todayIso = getTodayIsoDate(),
): ProjectActivityFilters {
  const periodValue = firstValue(search.period);
  const scopeValue = firstValue(search.scope);
  const dateValue = firstValue(search.date);
  const memberValue = firstValue(search.member);

  const period: ProjectActivityPeriod =
    periodValue === "weekly" || periodValue === "monthly"
      ? periodValue
      : "daily";
  const scope: ProjectActivityScope =
    scopeValue === "team" || scopeValue === "all" ? scopeValue : "me";
  const member =
    search.member === undefined
      ? "me"
      : memberValue === "" || memberValue === "all"
        ? null
        : memberValue === "me" || UUID.test(memberValue)
          ? memberValue
          : "me";

  return {
    period,
    date: isValidIsoDate(dateValue) ? dateValue : todayIso,
    scope,
    member,
  };
}

export function getProjectActivityMemberFilterValue(
  selectedMemberId: string | null,
  viewerId: string,
): string {
  if (selectedMemberId === null) return "all";
  return selectedMemberId === viewerId ? "me" : selectedMemberId;
}

export function getProjectActivityRange(
  filters: ProjectActivityFilters,
): ProjectActivityRange {
  let startDate = filters.date;
  let endExclusiveDate = addIsoDays(startDate, 1);

  if (filters.period === "weekly") {
    const weekday = new Date(`${filters.date}T12:00:00Z`).getUTCDay();
    const daysSinceSaturday = (weekday + 1) % 7;
    startDate = addIsoDays(filters.date, -daysSinceSaturday);
    endExclusiveDate = addIsoDays(startDate, 7);
  } else if (filters.period === "monthly") {
    const [year, month] = filters.date.split("-").map(Number);
    startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    endExclusiveDate =
      month === 12
        ? `${year + 1}-01-01`
        : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  }

  const endDate = addIsoDays(endExclusiveDate, -1);

  return {
    startDate,
    endDate,
    endExclusiveDate,
    startAt: tehranStartOfDay(startDate),
    endAt: tehranStartOfDay(endExclusiveDate),
    label:
      startDate === endDate
        ? formatIsoDate(startDate)
        : `${formatIsoDate(startDate)} تا ${formatIsoDate(endDate)}`,
  };
}

function addSeconds(
  total: number,
  entry: ProjectActivityTimeEntry,
): number {
  return total + entry.seconds;
}

/**
 * Groups the flat activity feed into one worklog per person:
 * completed tasks (from `task_moved -> done` events) plus every tracked
 * interval. This is what makes «تحلیل کارها» a daily record of who did what,
 * automatically, without a second manual log.
 */
export function groupProjectActivityByPerson({
  events,
  timeEntries,
  visiblePeople,
  selectedMemberId,
}: {
  events: ProjectActivityEvent[];
  timeEntries: ProjectActivityTimeEntry[];
  visiblePeople: ProjectActivityPersonRef[];
  selectedMemberId: string | null;
}): ProjectActivityPerson[] {
  const eventsByUser = new Map<string, ProjectActivityEvent[]>();
  for (const event of events) {
    if (!event.actorId) continue;
    const list = eventsByUser.get(event.actorId) ?? [];
    list.push(event);
    eventsByUser.set(event.actorId, list);
  }

  const entriesByUser = new Map<string, ProjectActivityTimeEntry[]>();
  for (const entry of timeEntries) {
    if (!entry.userId) continue;
    const list = entriesByUser.get(entry.userId) ?? [];
    list.push(entry);
    entriesByUser.set(entry.userId, list);
  }

  const activeIds = new Set([
    ...eventsByUser.keys(),
    ...entriesByUser.keys(),
  ]);
  const personById = new Map(
    visiblePeople.map((person) => [person.id, person] as const),
  );

  const targetIds = selectedMemberId
    ? personById.has(selectedMemberId)
      ? [selectedMemberId]
      : []
    : visiblePeople
        .filter((person) => activeIds.has(person.id))
        .map((person) => person.id);

  const people: ProjectActivityPerson[] = [];

  for (const userId of targetIds) {
    const person = personById.get(userId);
    if (!person) continue;

    const personEvents = [...(eventsByUser.get(userId) ?? [])].sort((a, b) =>
      a.occurredAt < b.occurredAt ? -1 : 1,
    );
    const personEntries = [...(entriesByUser.get(userId) ?? [])].sort((a, b) =>
      a.startedAt < b.startedAt ? -1 : 1,
    );

    // A task can be reopened and completed again; the worklog keeps the latest
    // completion inside the selected range and counts it once.
    const completedByTask = new Map<string, ProjectActivityEvent>();
    for (const event of personEvents) {
      if (event.eventType !== "task_moved" || event.toStatus !== "done") {
        continue;
      }
      const key = event.taskId ?? `event-${event.id}`;
      const existing = completedByTask.get(key);
      if (!existing || existing.occurredAt < event.occurredAt) {
        completedByTask.set(key, event);
      }
    }

    const completedTasks = [...completedByTask.values()]
      .map((event) => {
        const taskInputs = event.taskId
          ? personEntries.filter((entry) => entry.taskId === event.taskId)
          : [];
        return {
          eventId: event.id,
          taskId: event.taskId,
          taskTitle: event.taskTitle ?? "کار",
          projectId: event.projectId,
          projectName: event.projectName,
          completedAt: event.occurredAt,
          trackedSeconds: taskInputs.reduce(addSeconds, 0),
        };
      })
      .sort((a, b) => (a.completedAt < b.completedAt ? -1 : 1));

    people.push({
      ...person,
      trackedSeconds: personEntries.reduce(addSeconds, 0),
      completedTasks,
      timeEntries: personEntries,
      events: personEvents,
      eventCount: personEvents.length,
      commentCount: personEvents.filter(
        (event) => event.eventType === "comment_added",
      ).length,
    });
  }

  return people.sort(
    (a, b) =>
      b.trackedSeconds - a.trackedSeconds ||
      b.completedTasks.length - a.completedTasks.length ||
      a.fullName.localeCompare(b.fullName, "fa"),
  );
}

export type HrTaskInfo = {
  title: string;
  projectId: string | null;
  projectName: string;
  columnName: string;
  status: ProjectTaskStatus;
  dueDate: string | null;
  dueTime: string | null;
  createdAt: string | null;
  completedAt: string | null;
};

function isoDayDiff(fromIso: string, toIso: string): number {
  return Math.max(
    0,
    Math.round(
      (Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) /
        86_400_000,
    ),
  );
}

/**
 * HR-ready daily report: per person, the time spent per project and per task,
 * the task's column/state at the end of the day, and the deadlines that were
 * already missed. It intentionally ignores noise events (creation, assignment
 * changes, edits) — this is a work report, not an audit feed.
 */
export function buildHrDailyReport({
  isoDate,
  timeEntries,
  completedByUser,
  taskInfo,
  missedByUser,
  visiblePeople,
  selectedMemberId,
}: {
  isoDate: string;
  timeEntries: ProjectActivityTimeEntry[];
  /** person -> task -> completion time, only for completions on the report day. */
  completedByUser: Map<string, Map<string, string>>;
  taskInfo: Map<string, HrTaskInfo>;
  missedByUser: Map<string, HrMissedDeadline[]>;
  visiblePeople: ProjectActivityPersonRef[];
  selectedMemberId: string | null;
}): HrDailyReport {
  const personById = new Map(
    visiblePeople.map((person) => [person.id, person] as const),
  );
  const entriesByUser = new Map<string, ProjectActivityTimeEntry[]>();

  for (const entry of timeEntries) {
    if (!entry.userId) continue;
    const list = entriesByUser.get(entry.userId) ?? [];
    list.push(entry);
    entriesByUser.set(entry.userId, list);
  }

  const targetIds = selectedMemberId
    ? personById.has(selectedMemberId)
      ? [selectedMemberId]
      : []
    : visiblePeople.map((person) => person.id);

  const people: HrPersonReport[] = [];

  for (const userId of targetIds) {
    const person = personById.get(userId);
    if (!person) continue;

    const entries = entriesByUser.get(userId) ?? [];
    const completed = completedByUser.get(userId) ?? new Map<string, string>();
    const completedIds = new Set(completed.keys());
    const missed = missedByUser.get(userId) ?? [];

    if (entries.length === 0 && completedIds.size === 0 && missed.length === 0) {
      continue;
    }

    const secondsByTask = new Map<string, number>();
    for (const entry of entries) {
      secondsByTask.set(
        entry.taskId,
        (secondsByTask.get(entry.taskId) ?? 0) + entry.seconds,
      );
    }

    const projectSeconds = new Map<string, HrProjectTime>();
    for (const entry of entries) {
      const info = taskInfo.get(entry.taskId);
      const projectId = info?.projectId ?? entry.projectId;
      const key = projectId ?? "none";
      const current = projectSeconds.get(key) ?? {
        projectId,
        projectName: info?.projectName ?? entry.projectName ?? "بدون پروژه",
        seconds: 0,
      };
      current.seconds += entry.seconds;
      projectSeconds.set(key, current);
    }

    const taskRows: HrTaskRow[] = [];
    const taskIds = new Set([...secondsByTask.keys(), ...completedIds]);

    for (const taskId of taskIds) {
      const info = taskInfo.get(taskId);
      const seconds = secondsByTask.get(taskId) ?? 0;
      const status: ProjectTaskStatus = info?.status ?? "todo";
      const dueDate = info?.dueDate ?? null;
      const completedToday = completedIds.has(taskId);
      const taskEntries = entries
        .filter((entry) => entry.taskId === taskId)
        .sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));

      taskRows.push({
        taskId,
        title: info?.title ?? "کار حذف‌شده",
        projectId: info?.projectId ?? null,
        projectName: info?.projectName ?? "بدون پروژه",
        columnName: info?.columnName ?? "—",
        status,
        seconds,
        dueDate,
        dueTime: info?.dueTime ?? null,
        createdAt: info?.createdAt ?? null,
        startedAt: taskEntries[0]?.startedAt ?? null,
        finishedAt:
          completed.get(taskId) ?? info?.completedAt ?? null,
        overdue: Boolean(dueDate && dueDate < isoDate && !completedToday && status !== "done"),
        completedToday,
      });
    }

    taskRows.sort(
      (a, b) =>
        Number(b.completedToday) - Number(a.completedToday) ||
        Number(b.overdue) - Number(a.overdue) ||
        b.seconds - a.seconds ||
        a.title.localeCompare(b.title, "fa"),
    );

    people.push({
      ...person,
      totalSeconds: entries.reduce((total, entry) => total + entry.seconds, 0),
      projectTimes: [...projectSeconds.values()].sort(
        (a, b) => b.seconds - a.seconds,
      ),
      tasks: taskRows,
      missedDeadlines: [...missed].sort(
        (a, b) => b.daysLate - a.daysLate,
      ),
      completedCount: completedIds.size,
      inProgressCount: taskRows.filter(
        (task) => task.seconds > 0 && task.status === "doing",
      ).length,
      notStartedCount: taskRows.filter(
        (task) => task.seconds > 0 && task.status === "todo",
      ).length,
      trackedTaskCount: taskRows.filter((task) => task.seconds > 0).length,
    });
  }

  people.sort(
    (a, b) =>
      b.totalSeconds - a.totalSeconds ||
      b.completedCount - a.completedCount ||
      b.missedDeadlines.length - a.missedDeadlines.length ||
      a.fullName.localeCompare(b.fullName, "fa"),
  );

  const projectTotals = new Map<string, HrProjectTime>();
  for (const person of people) {
    for (const project of person.projectTimes) {
      const key = project.projectId ?? "none";
      const current = projectTotals.get(key) ?? { ...project, seconds: 0 };
      current.seconds += project.seconds;
      projectTotals.set(key, current);
    }
  }

  return {
    isoDate,
    people,
    projectTotals: [...projectTotals.values()].sort(
      (a, b) => b.seconds - a.seconds,
    ),
    totals: {
      seconds: people.reduce((total, person) => total + person.totalSeconds, 0),
      completed: people.reduce(
        (total, person) => total + person.completedCount,
        0,
      ),
      inProgress: people.reduce(
        (total, person) => total + person.inProgressCount,
        0,
      ),
      notStarted: people.reduce(
        (total, person) => total + person.notStartedCount,
        0,
      ),
      missed: people.reduce(
        (total, person) => total + person.missedDeadlines.length,
        0,
      ),
      people: people.length,
      projects: projectTotals.size,
    },
  };
}

/** Days a deadline is late relative to the report day (0 = not late). */
export function daysLateFrom(dueDate: string, isoDate: string): number {
  return isoDayDiff(dueDate, isoDate);
}
