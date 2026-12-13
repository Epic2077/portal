import { addDaysToIsoDate } from "@/components/shared/persian-calendar";
import {
  isProjectPriority,
  isProjectTaskStatus,
  type ProjectTaskFilters,
  type ProjectTaskItem,
} from "@/lib/projects/types";

type SearchValue = string | string[] | undefined;
type SearchParams = Record<string, SearchValue>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function firstValue(value: SearchValue): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function normalizeProjectTaskFilters(
  search: SearchParams,
): ProjectTaskFilters {
  const status = firstValue(search.status);
  const priority = firstValue(search.priority);
  const due = firstValue(search.due);
  const assignee = firstValue(search.assignee);

  return {
    q: firstValue(search.q).trim().slice(0, 120),
    status:
      status === "open" ||
      status === "all" ||
      isProjectTaskStatus(status)
        ? status
        : "all",
    priority: isProjectPriority(priority) ? priority : "all",
    due:
      due === "overdue" ||
      due === "today" ||
      due === "week" ||
      due === "none"
        ? due
        : "any",
    assignee:
      assignee === "all" || isValidProjectTaskAssigneeFilter(assignee)
        ? assignee
        : "all",
  };
}

export function createProjectTaskFilterParams(
  filters: ProjectTaskFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.priority !== "all") params.set("priority", filters.priority);
  if (filters.due !== "any") params.set("due", filters.due);
  if (filters.assignee !== "all") params.set("assignee", filters.assignee);
  return params;
}

export function countProjectTaskFilters(
  filters: ProjectTaskFilters,
): number {
  return (
    Number(Boolean(filters.q)) +
    Number(filters.status !== "all") +
    Number(filters.priority !== "all") +
    Number(filters.due !== "any") +
    Number(filters.assignee !== "all")
  );
}

export function filterProjectTasks(
  tasks: readonly ProjectTaskItem[],
  filters: ProjectTaskFilters,
  todayIso: string,
): ProjectTaskItem[] {
  const needle = filters.q.trim().toLocaleLowerCase("fa");
  const weekEnd = addDaysToIsoDate(todayIso, 7);
  const [assigneeKind, assigneeId] = filters.assignee.split(":", 2);

  return tasks.filter((task) => {
    if (filters.status === "open" && task.status === "done") return false;
    if (
      filters.status !== "all" &&
      filters.status !== "open" &&
      task.status !== filters.status
    ) {
      return false;
    }

    if (filters.priority !== "all" && task.priority !== filters.priority) {
      return false;
    }

    if (
      filters.due === "overdue" &&
      (!task.dueDate || task.dueDate >= todayIso)
    ) {
      return false;
    }
    if (filters.due === "today" && task.dueDate !== todayIso) return false;
    if (
      filters.due === "week" &&
      (!task.dueDate || task.dueDate < todayIso || task.dueDate > weekEnd)
    ) {
      return false;
    }
    if (filters.due === "none" && task.dueDate) return false;

    if (
      filters.assignee !== "all" &&
      !(
        (assigneeKind === "user" &&
          task.assignedUserIds.includes(assigneeId)) ||
        (assigneeKind === "team" &&
          task.assignedTeamIds.includes(assigneeId))
      )
    ) {
      return false;
    }

    if (needle) {
      const haystack = [
        task.title,
        task.description,
        task.projectName,
        ...task.assignees.map((item) => item.name),
      ]
        .filter((value): value is string => Boolean(value))
        .join(" ")
        .toLocaleLowerCase("fa");
      if (!haystack.includes(needle)) return false;
    }

    return true;
  });
}

export function isValidProjectTaskAssigneeFilter(value: string): boolean {
  const [kind, id] = value.split(":", 2);
  return (kind === "user" || kind === "team") && UUID.test(id ?? "");
}
