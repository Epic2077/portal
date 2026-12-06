"use client";

import { useDeferredValue, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import {
  DraggableTaskCard,
  TaskCardPreview,
  statusAccent,
} from "@/components/projects/board-task-card";
import { BoardTaskComposer } from "@/components/projects/board-task-composer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setProjectTaskStatus } from "@/lib/projects/actions";
import {
  PROJECT_PRIORITIES,
  PROJECT_PRIORITY_LABELS,
  type ProjectColumn,
  type ProjectPersonPreview,
  type ProjectPriority,
  type ProjectTaskItem,
  type ProjectTeamOption,
} from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-[11px] outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function BoardColumn({
  column,
  tasks,
  projectId,
  orgSlug,
  columns,
  people,
  teams,
  defaultAssigneeId,
  todayIso,
  canManage,
  viewerId,
  workflowAvailable,
  mobileActive,
}: {
  column: ProjectColumn;
  tasks: ProjectTaskItem[];
  projectId: string;
  orgSlug: string;
  columns: ProjectColumn[];
  people: ProjectPersonPreview[];
  teams: ProjectTeamOption[];
  defaultAssigneeId: string;
  todayIso: string;
  canManage: boolean;
  viewerId: string;
  workflowAvailable: boolean;
  mobileActive: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${column.id}`,
  });

  return (
    <section
      ref={setNodeRef}
      aria-label={column.name}
      className={cn(
        "flex w-[85vw] max-w-80 shrink-0 snap-start flex-col rounded-2xl border bg-muted/30 transition-colors md:w-80",
        !mobileActive && "hidden md:flex",
        mobileActive && "w-full max-w-none md:w-80 md:max-w-80",
        isOver && "border-primary/50 bg-primary/5",
      )}
    >
      <header className="flex items-center gap-1.5 px-2.5 py-2">
        <span
          className={cn("size-2 rounded-full", statusAccent(column.status))}
          aria-hidden
        />
        <h2 className="min-w-0 flex-1 truncate text-[11px] font-semibold">
          {column.name}
        </h2>
        <span className="rounded-full bg-background px-1.5 text-[9px] tabular-nums text-muted-foreground">
          {tasks.length}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="ms-auto"
          onClick={() => setAdding((current) => !current)}
          aria-label={`افزودن کار به ${column.name}`}
        >
          <PlusIcon className="size-3" />
        </Button>
      </header>

      <div className="flex-1 space-y-1.5 px-1.5 pb-1.5 md:max-h-[65vh] md:overflow-y-auto">
        {tasks.map((task) => (
          <DraggableTaskCard
            key={task.id}
            task={task}
            orgSlug={orgSlug}
            columns={columns}
            people={people}
            teams={teams}
            todayIso={todayIso}
            canDelete={canManage || task.createdById === viewerId}
            workflowAvailable={workflowAvailable}
          />
        ))}

        {tasks.length === 0 && !adding ? (
          <p className="rounded-lg border border-dashed px-2 py-6 text-center text-[10px] text-muted-foreground">
            کاری در این ستون نیست
          </p>
        ) : null}

        {adding ? (
          <BoardTaskComposer
            projectId={projectId}
            column={column}
            people={people}
            teams={teams}
            defaultAssigneeId={defaultAssigneeId}
            todayIso={todayIso}
            workflowAvailable={workflowAvailable}
            onClose={() => setAdding(false)}
          />
        ) : null}
      </div>

      {!adding ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="m-1.5 mt-0 flex items-center justify-center gap-1 rounded-lg border border-dashed py-1.5 text-[10px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
        >
          <PlusIcon className="size-3" />
          افزودن کار
        </button>
      ) : null}
    </section>
  );
}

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
}) {
  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState<"all" | ProjectPriority>("all");
  const [assignee, setAssignee] = useState("all");
  const [mobileColumnId, setMobileColumnId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<
    Record<string, { fromColumnId: string; toColumn: ProjectColumn }>
  >({});
  const deferredQuery = useDeferredValue(query);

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

  const filtered = useMemo(() => {
    const needle = deferredQuery.trim().toLocaleLowerCase("fa");

    return merged.filter((task) => {
      if (priority !== "all" && task.priority !== priority) return false;
      if (assignee !== "all") {
        const [kind, id] = assignee.split(":", 2);
        const matchesUser =
          kind === "user" && task.assignedUserIds.includes(id);
        const matchesTeam =
          kind === "team" && task.assignedTeamIds.includes(id);
        if (!matchesUser && !matchesTeam) return false;
      }
      if (needle) {
        const haystack =
          `${task.title} ${task.description ?? ""} ${task.assignees.map((item) => item.name).join(" ")}`.toLocaleLowerCase(
            "fa",
          );
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [merged, deferredQuery, priority, assignee]);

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

  const activeFilters =
    (query ? 1 : 0) +
    (priority !== "all" ? 1 : 0) +
    (assignee !== "all" ? 1 : 0);

  return (
    <section aria-label="تخته کارها" className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card px-2.5 py-2">
        <div className="relative min-w-40 flex-1">
          <SearchIcon className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جستجو در کارها…"
            aria-label="جستجو در کارها"
            className="h-8 ps-8 text-xs"
          />
        </div>

        <select
          value={assignee}
          onChange={(event) => setAssignee(event.target.value)}
          className={selectClass}
          aria-label="مسئول یا تیم"
        >
          <option value="all">همه مسئول‌ها</option>
          {people.map((person) => (
            <option key={person.id} value={`user:${person.id}`}>
              {person.fullName}
            </option>
          ))}
          {teams.map((team) => (
            <option key={team.id} value={`team:${team.id}`}>
              تیم {team.name}
            </option>
          ))}
        </select>

        <select
          value={priority}
          onChange={(event) =>
            setPriority(event.target.value as "all" | ProjectPriority)
          }
          className={selectClass}
          aria-label="اولویت"
        >
          <option value="all">همه اولویت‌ها</option>
          {PROJECT_PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {PROJECT_PRIORITY_LABELS[value]}
            </option>
          ))}
        </select>

        {activeFilters > 0 ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setPriority("all");
              setAssignee("all");
            }}
            className="inline-flex items-center gap-1 text-[10px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <XIcon className="size-3" />
            پاک کردن
          </button>
        ) : null}

        <span className="ms-auto text-[10px] tabular-nums text-muted-foreground">
          {filtered.length} کار
        </span>
      </div>

      <p className="text-[10px] text-muted-foreground md:hidden">
        ستون را انتخاب کنید؛ برای انتقال کار، وضعیت آن را از روی کارت تغییر دهید.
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
