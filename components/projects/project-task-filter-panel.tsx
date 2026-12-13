"use client";

import Link from "next/link";
import { FilterIcon, SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FilterPanel } from "@/components/projects/adaptive-section";
import {
  PROJECT_DUE_FILTER_LABELS,
  PROJECT_PRIORITIES,
  PROJECT_PRIORITY_LABELS,
  PROJECT_TASK_STATUS_LABELS,
  type ProjectTaskAssignee,
  type ProjectTaskFilters,
} from "@/lib/projects/types";
import {
  countProjectTaskFilters,
  isValidProjectTaskAssigneeFilter,
} from "@/lib/projects/task-filters";

type FilterChoice = {
  value: string;
  label: string;
};

export function ProjectTaskFilterPanel({
  action,
  clearHref,
  filters,
  assignees,
  scope,
  projects,
}: {
  action: string;
  clearHref: string;
  filters: ProjectTaskFilters;
  assignees: ProjectTaskAssignee[];
  scope?: {
    value: string;
    defaultValue: string;
    options: FilterChoice[];
  };
  projects?: {
    value: string;
    options: { id: string; name: string }[];
  };
}) {
  const activeCount =
    countProjectTaskFilters(filters) +
    Number(Boolean(scope && scope.value !== scope.defaultValue)) +
    Number(Boolean(projects && projects.value !== "all"));
  const selectedAssigneeIsAvailable =
    filters.assignee === "all" ||
    assignees.some(
      (assignee) =>
        filters.assignee === `${assignee.kind}:${assignee.id}`,
    );

  return (
    <FilterPanel activeCount={activeCount}>
      <form
        method="get"
        action={action}
        className="flex flex-wrap items-end gap-2"
      >
        <label className="min-w-44 flex-1 space-y-1 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <SearchIcon className="size-3" />
            جستجو
          </span>
          <Input
            name="q"
            defaultValue={filters.q}
            placeholder="عنوان، توضیح یا مسئول کار…"
            className="h-8"
          />
        </label>

        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <FilterIcon className="size-3" />
            وضعیت
          </span>
          <select
            name="status"
            defaultValue={filters.status}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">همه</option>
            <option value="open">باز</option>
            {Object.entries(PROJECT_TASK_STATUS_LABELS).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </select>
        </label>

        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span>اولویت</span>
          <select
            name="priority"
            defaultValue={filters.priority}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">همه</option>
            {PROJECT_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PROJECT_PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span>مهلت</span>
          <select
            name="due"
            defaultValue={filters.due}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {Object.entries(PROJECT_DUE_FILTER_LABELS).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </select>
        </label>

        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span>مسئول یا تیم</span>
          <select
            name="assignee"
            defaultValue={filters.assignee}
            className="h-8 max-w-52 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">همه مسئول‌ها</option>
            {!selectedAssigneeIsAvailable &&
            isValidProjectTaskAssigneeFilter(filters.assignee) ? (
              <option value={filters.assignee}>فیلتر انتخاب‌شده</option>
            ) : null}
            {assignees.map((assignee) => (
              <option
                key={`${assignee.kind}:${assignee.id}`}
                value={`${assignee.kind}:${assignee.id}`}
              >
                {assignee.kind === "team" ? `تیم ${assignee.name}` : assignee.name}
              </option>
            ))}
          </select>
        </label>

        {scope ? (
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span>دامنه</span>
            <select
              name="scope"
              defaultValue={scope.value}
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {scope.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {projects ? (
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span>پروژه</span>
            <select
              name="project"
              defaultValue={projects.value}
              className="h-8 max-w-40 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">همه پروژه‌ها</option>
              {projects.options.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <Button type="submit" size="sm" className="h-8">
          اعمال
        </Button>
        <Link
          href={clearHref}
          className="pb-1.5 text-[10px] text-muted-foreground hover:text-foreground"
        >
          پاک کردن
        </Link>
      </form>
    </FilterPanel>
  );
}
