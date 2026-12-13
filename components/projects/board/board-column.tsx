"use client";

import {
  ProjectColumn,
  ProjectPersonPreview,
  ProjectTaskItem,
  ProjectTeamOption,
} from "@/lib/projects/types";
import { useDroppable } from "@dnd-kit/core";
import { cn } from "cn";
import { useState } from "react";
import { DraggableTaskCard, statusAccent } from "../board-task-card";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "lucide-react";
import { BoardTaskComposer } from "../board-task-composer";

export default function BoardColumn({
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
