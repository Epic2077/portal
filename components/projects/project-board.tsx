"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { toast } from "sonner";

import { TaskCardPreview } from "@/components/projects/board-task-card";
import { ProjectTaskFilterPanel } from "@/components/projects/project-task-filter-panel";
import { setProjectTaskStatus } from "@/lib/projects/actions";
import {
  type ProjectColumn,
  type ProjectPersonPreview,
  type ProjectTaskAssignee,
  type ProjectTaskFilters,
  type ProjectTaskItem,
  type ProjectTeamOption,
} from "@/lib/projects/types";
import { filterProjectTasks } from "@/lib/projects/task-filters";
import { cn } from "@/lib/utils";
import BoardColumn from "./board/board-column";

export function ProjectBoard({
  projectId,
  orgSlug,
  columns,
  tasks,
  people,
  teams,
  defaultAssigneeId,
  todayIso,
  canManage,
  viewerId,
  workflowAvailable,
  filters,
}: {
  projectId: string;
  orgSlug: string;
  columns: ProjectColumn[];
  tasks: ProjectTaskItem[];
  people: ProjectPersonPreview[];
  teams: ProjectTeamOption[];
  defaultAssigneeId: string;
  todayIso: string;
  canManage: boolean;
  viewerId: string;
  workflowAvailable: boolean;
  filters: ProjectTaskFilters;
}) {
  const [mobileColumnId, setMobileColumnId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<
    Record<string, { fromColumnId: string; toColumn: ProjectColumn }>
  >({});
  const merged = useMemo(
    () =>
      tasks.map((task) => {
        const override = overrides[task.id];
        return override && task.columnId === override.fromColumnId
          ? {
              ...task,
              columnId: override.toColumn.id,
              columnName: override.toColumn.name,
              status: override.toColumn.status,
            }
          : task;
      }),
    [tasks, overrides],
  );

  const filtered = useMemo(
    () => filterProjectTasks(merged, filters, todayIso),
    [merged, filters, todayIso],
  );
  const assignees: ProjectTaskAssignee[] = [
    ...people.map((person) => ({
      kind: "user" as const,
      id: person.id,
      name: person.fullName,
    })),
    ...teams.map((team) => ({
      kind: "team" as const,
      id: team.id,
      name: team.name,
    })),
  ];

  const firstPopulatedColumn =
    columns.find((column) =>
      filtered.some((task) => task.columnId === column.id),
    ) ??
    columns[0] ??
    null;
  const mobileColumn =
    columns.find((column) => column.id === mobileColumnId) ??
    firstPopulatedColumn;

  const activeTask = merged.find((task) => task.id === activeId) ?? null;

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
  );

  async function moveTask(task: ProjectTaskItem, toColumn: ProjectColumn) {
    const fromColumnId =
      tasks.find((entry) => entry.id === task.id)?.columnId ?? task.columnId;
    setOverrides((current) => ({
      ...current,
      [task.id]: { fromColumnId, toColumn },
    }));

    const formData = new FormData();
    formData.set("id", task.id);
    if (workflowAvailable) {
      formData.set("column_id", toColumn.id);
    } else {
      formData.set("status", toColumn.status);
    }

    try {
      const result = await setProjectTaskStatus(undefined, formData);
      if (result?.error) throw new Error(result.error);
    } catch (error) {
      setOverrides((current) => {
        const next = { ...current };
        delete next[task.id];
        return next;
      });
      toast.error(
        error instanceof Error
          ? error.message
          : "جابه‌جایی کار ممکن نشد. دوباره تلاش کنید.",
      );
    }
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const overId = String(event.over?.id ?? "");
    if (!overId.startsWith("column:")) return;

    const targetColumn = columns.find(
      (column) => column.id === overId.slice("column:".length),
    );
    const task = merged.find((entry) => entry.id === event.active.id);
    if (!targetColumn || !task || task.columnId === targetColumn.id) return;

    void moveTask(task, targetColumn);
  }

  return (
    <section aria-label="تخته کارها" className="space-y-2.5">
      <ProjectTaskFilterPanel
        action={`/${orgSlug}/projects/${projectId}`}
        clearHref={`/${orgSlug}/projects/${projectId}`}
        filters={filters}
        assignees={assignees}
      />
      <p className="text-[10px] text-muted-foreground">
        {filtered.length} کار با فیلترهای انتخاب‌شده
      </p>

      <p className="text-[10px] text-muted-foreground md:hidden">
        ستون را انتخاب کنید؛ برای انتقال کار، وضعیت آن را از روی کارت تغییر
        دهید.
      </p>

      {columns.length > 1 ? (
        <nav
          aria-label="انتخاب ستون کار"
          className="flex gap-1.5 overflow-x-auto pb-0.5 md:hidden"
        >
          {columns.map((column) => {
            const count = filtered.filter(
              (task) => task.columnId === column.id,
            ).length;
            const selected = column.id === mobileColumn?.id;

            return (
              <button
                key={column.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setMobileColumnId(column.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[10px] transition-colors",
                  selected
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{column.name}</span>
                <span className="rounded-full bg-background/80 px-1.5 py-0.5 tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </nav>
      ) : null}

      <DndContext
        id={`project-board-${projectId}`}
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-2.5 overflow-x-hidden pb-2 md:snap-x md:snap-mandatory md:overflow-x-auto">
          {columns.map((column) => (
            <BoardColumn
              key={column.id}
              column={column}
              tasks={filtered.filter((task) => task.columnId === column.id)}
              projectId={projectId}
              orgSlug={orgSlug}
              columns={columns}
              people={people}
              teams={teams}
              defaultAssigneeId={defaultAssigneeId}
              todayIso={todayIso}
              canManage={canManage}
              viewerId={viewerId}
              workflowAvailable={workflowAvailable}
              mobileActive={column.id === mobileColumn?.id}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={null}>
          {activeTask ? (
            <TaskCardPreview
              task={activeTask}
              orgSlug={orgSlug}
              columns={columns}
              todayIso={todayIso}
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </section>
  );
}
