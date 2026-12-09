"use client";

import Link from "next/link";
import { useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowUpRightIcon,
  GripVerticalIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";

import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { TaskAssignmentFields } from "@/components/projects/task-assignment-fields";
import {
  PersonAvatar,
  PriorityBadge,
} from "@/components/projects/project-badges";
import { TaskCommentsPreview } from "@/components/projects/task-comments-preview";
import {
  TaskDeadlineBadge,
  TaskTimerControl,
} from "@/components/projects/task-time-controls";
import { ShamsiDatePicker } from "@/components/shared/shamsi-date-picker";
import { Input } from "@/components/ui/input";
import {
  deleteProjectTask,
  setProjectTaskStatus,
  updateProjectTask,
} from "@/lib/projects/actions";
import {
  PROJECT_PRIORITIES,
  PROJECT_PRIORITY_LABELS,
  PROJECT_TASK_STATUSES,
  PROJECT_TASK_STATUS_LABELS,
  taskDueState,
  type ProjectColumn,
  type ProjectPersonPreview,
  type ProjectTaskItem,
  type ProjectTaskStatus,
  type ProjectTeamOption,
} from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const selectClass =
  "h-7 w-full rounded-lg border border-input bg-transparent px-1.5 text-[10px] outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const textareaClass =
  "w-full rounded-lg border border-input bg-transparent px-2 py-1.5 text-[10px] leading-5 outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function TaskColumnSelect({
  task,
  columns,
  workflowAvailable,
}: {
  task: ProjectTaskItem;
  columns: ProjectColumn[];
  workflowAvailable: boolean;
}) {
  const [selectedColumnId, setSelectedColumnId] = useState(task.columnId);
  const [pending, setPending] = useState(false);

  async function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const select = event.currentTarget;
    const column = columns.find((item) => item.id === select.value);
    if (!column || column.id === selectedColumnId) return;

    const formData = new FormData();
    formData.set("id", task.id);
    if (workflowAvailable) {
      formData.set("column_id", column.id);
    } else {
      formData.set("status", column.status);
    }

    setPending(true);
    try {
      const result = await setProjectTaskStatus(undefined, formData);
      if (result?.error) throw new Error(result.error);
      setSelectedColumnId(column.id);
      toast.success("کار به ستون انتخاب‌شده منتقل شد.");
    } catch (error) {
      select.value = selectedColumnId;
      toast.error(
        error instanceof Error
          ? error.message
          : "به‌روزرسانی ستون ممکن نشد. دوباره تلاش کنید.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <select
      value={selectedColumnId}
      onChange={handleChange}
      disabled={pending}
      aria-label="انتقال کار"
      className="h-6 max-w-32 rounded-md border border-input bg-transparent px-1 text-[9px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      {columns.map((column) => (
        <option key={column.id} value={column.id}>
          {column.name}
        </option>
      ))}
    </select>
  );
}

function TaskAssignees({ task }: { task: ProjectTaskItem }) {
  if (task.assignees.length === 0) {
    return (
      <span className="text-muted-foreground">
        {task.assigneeName ?? "بدون مسئول"}
      </span>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-1">
      {task.assignees.slice(0, 3).map((assignee) =>
        assignee.kind === "user" ? (
          <span
            key={`user-${assignee.id}`}
            className="inline-flex items-center gap-1"
          >
            <PersonAvatar name={assignee.name} className="size-4 text-[8px]" />
            <span className="max-w-24 truncate">{assignee.name}</span>
          </span>
        ) : (
          <span
            key={`team-${assignee.id}`}
            className="max-w-28 truncate rounded-full bg-muted px-1.5 py-0.5"
          >
            تیم {assignee.name}
          </span>
        ),
      )}
      {task.assignees.length > 3 ? (
        <span>+{task.assignees.length - 3}</span>
      ) : null}
    </span>
  );
}

function TaskCardBody({
  task,
  orgSlug,
  columns,
  people,
  teams,
  todayIso,
  canDelete,
  workflowAvailable,
  overlay,
  dragHandle,
}: {
  task: ProjectTaskItem;
  orgSlug: string;
  columns: ProjectColumn[];
  people: ProjectPersonPreview[];
  teams: ProjectTeamOption[];
  todayIso: string;
  canDelete: boolean;
  workflowAvailable: boolean;
  overlay?: boolean;
  dragHandle?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const done = task.status === "done";
  const dueState = taskDueState(task.dueDate, todayIso);
  const taskUrl = `/${orgSlug}/projects/${task.projectId}/tasks/${task.id}`;

  return (
    <article
      className={cn(
        "rounded-xl border bg-card p-2 shadow-xs transition-colors",
        done && "bg-muted/30",
        !done &&
          dueState === "overdue" &&
          "border-rose-400/70 bg-rose-50/40 dark:border-rose-400/30 dark:bg-rose-400/5",
        !done &&
          (dueState === "today" || dueState === "soon") &&
          "border-amber-300/70 bg-amber-50/30 dark:border-amber-400/25 dark:bg-amber-400/5",
        overlay && "rotate-2 shadow-lg ring-2 ring-primary/20",
      )}
    >
      <div className="flex items-start gap-1.5">
        {dragHandle}
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1.5">
            <h3
              className={cn(
                "min-w-0 flex-1 text-[11px] font-semibold leading-5",
                done && "text-muted-foreground line-through",
              )}
            >
              {overlay ? (
                task.title
              ) : (
                <Link
                  href={taskUrl}
                  className="transition-colors hover:text-primary"
                >
                  {task.title}
                </Link>
              )}
            </h3>
            {!overlay ? (
              <Link
                href={taskUrl}
                aria-label={`جزئیات کار ${task.title}`}
                title="جزئیات کار"
                className="inline-flex shrink-0 items-center gap-0.5 rounded-md px-1 py-0.5 text-[8px] font-medium text-background transition-colors hover:bg-primary/5 hover:text-primary hover:border hover:border-primary bg-primary"
              >
                <ArrowUpRightIcon className="size-2.5" />
                جزئیات
              </Link>
            ) : null}
            {task.hasUnreadActivity && !overlay ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[8px] font-medium text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">
                <span className="size-1 rounded-full bg-amber-600 dark:bg-amber-300" />
                جدید
              </span>
            ) : null}
          </div>
          {task.description ? (
            <p className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-muted-foreground">
              {task.description}
            </p>
          ) : null}

          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[9px] text-muted-foreground">
            <PriorityBadge priority={task.priority} />
            <TaskDeadlineBadge
              dueDate={task.dueDate}
              dueTime={task.dueTime}
              todayIso={todayIso}
            />
            <span className="ms-auto">
              <TaskAssignees task={task} />
            </span>
          </div>

          {workflowAvailable && !overlay ? (
            <div className="mt-1.5 border-t pt-1.5">
              <TaskTimerControl
                taskId={task.id}
                trackedSeconds={task.trackedSeconds}
                activeTimerStartedAt={task.activeTimerStartedAt}
                done={done}
              />
            </div>
          ) : null}

          {overlay ? null : (
            <>
              {task.commentCount > 0 ? (
                <div className="mt-1.5 border-t pt-1.5">
                  <TaskCommentsPreview
                    key={`${task.id}-${task.hasUnreadActivity}`}
                    taskId={task.id}
                    commentCount={task.commentCount}
                    recentComments={task.recentComments}
                    hasUnreadActivity={task.hasUnreadActivity}
                  />
                </div>
              ) : null}

              <div
                className={cn(
                  "mt-1.5 flex items-center gap-1",
                  task.commentCount === 0 && "border-t pt-1.5",
                )}
              >
                <button
                  type="button"
                  onClick={() => setEditing((current) => !current)}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[9px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-expanded={editing}
                >
                  <PencilIcon className="size-2.5" />
                  ویرایش
                </button>

                <TaskColumnSelect
                  task={task}
                  columns={columns}
                  workflowAvailable={workflowAvailable}
                />

                {canDelete ? (
                  <AdminForm
                    action={deleteProjectTask}
                    hideSubmit
                    className="ms-auto inline-flex"
                  >
                    <input type="hidden" name="id" value={task.id} />
                    <ConfirmSubmit message={`کار «${task.title}» حذف شود؟`}>
                      <Trash2Icon className="size-3" />
                      <span className="sr-only">حذف کار</span>
                    </ConfirmSubmit>
                  </AdminForm>
                ) : null}
              </div>

              {editing ? (
                <AdminForm
                  action={updateProjectTask}
                  submitLabel="ذخیره"
                  size="sm"
                  className="mt-1.5 space-y-1.5 rounded-lg border bg-muted/10 p-1.5"
                >
                  <input type="hidden" name="id" value={task.id} />
                  {workflowAvailable ? (
                    <input type="hidden" name="status" value={task.status} />
                  ) : null}
                  <Input
                    name="title"
                    defaultValue={task.title}
                    maxLength={200}
                    required
                    className="h-7 text-[10px]"
                  />
                  <textarea
                    name="description"
                    rows={2}
                    maxLength={4000}
                    defaultValue={task.description ?? ""}
                    placeholder="توضیح (اختیاری)"
                    className={textareaClass}
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="space-y-0.5 text-[9px] text-muted-foreground">
                      <span>ستون</span>
                      {workflowAvailable ? (
                        <select
                          name="column_id"
                          defaultValue={task.columnId}
                          className={selectClass}
                        >
                          {columns.map((column) => (
                            <option key={column.id} value={column.id}>
                              {column.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select
                          name="status"
                          defaultValue={task.status}
                          className={selectClass}
                        >
                          {PROJECT_TASK_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {PROJECT_TASK_STATUS_LABELS[status]}
                            </option>
                          ))}
                        </select>
                      )}
                    </label>
                    <label className="space-y-0.5 text-[9px] text-muted-foreground">
                      <span>اولویت</span>
                      <select
                        name="priority"
                        defaultValue={task.priority}
                        className={selectClass}
                      >
                        {PROJECT_PRIORITIES.map((priority) => (
                          <option key={priority} value={priority}>
                            {PROJECT_PRIORITY_LABELS[priority]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {workflowAvailable ? (
                      <div className="col-span-2">
                        <TaskAssignmentFields
                          people={people}
                          teams={teams}
                          userIds={task.assignedUserIds}
                          departmentIds={task.assignedTeamIds}
                          compact
                        />
                      </div>
                    ) : (
                      <label className="space-y-0.5 text-[9px] text-muted-foreground">
                        <span>مسئول</span>
                        <select
                          name="assignee_id"
                          defaultValue={task.assigneeId ?? ""}
                          className={selectClass}
                        >
                          <option value="">بدون مسئول</option>
                          {people.map((person) => (
                            <option key={person.id} value={person.id}>
                              {person.fullName}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="col-span-2">
                      <ShamsiDatePicker
                        name="due_date"
                        label="مهلت"
                        defaultIso={task.dueDate ?? todayIso}
                        allowEmpty
                      />
                    </div>
                    {workflowAvailable ? (
                      <label className="col-span-2 flex items-center gap-2 text-[9px] text-muted-foreground">
                        <span>ساعت مهلت</span>
                        <input
                          type="time"
                          name="due_time"
                          defaultValue={task.dueTime?.slice(0, 5) ?? ""}
                          className={selectClass}
                        />
                      </label>
                    ) : null}
                  </div>
                </AdminForm>
              ) : null}
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export function DraggableTaskCard({
  task,
  orgSlug,
  columns,
  people,
  teams,
  todayIso,
  canDelete,
  workflowAvailable,
}: {
  task: ProjectTaskItem;
  orgSlug: string;
  columns: ProjectColumn[];
  people: ProjectPersonPreview[];
  teams: ProjectTeamOption[];
  todayIso: string;
  canDelete: boolean;
  workflowAvailable: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: task.id });

  return (
    <div
      ref={setNodeRef}
      id={`task-${task.id}`}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(isDragging && "opacity-40")}
    >
      <TaskCardBody
        task={task}
        orgSlug={orgSlug}
        columns={columns}
        people={people}
        teams={teams}
        todayIso={todayIso}
        canDelete={canDelete}
        workflowAvailable={workflowAvailable}
        dragHandle={
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label="جابه‌جایی کار"
            className="mt-0.5 flex size-5 shrink-0 touch-none cursor-grab items-center justify-center rounded text-muted-foreground/50 transition-colors hover:bg-muted hover:text-foreground active:cursor-grabbing"
          >
            <GripVerticalIcon className="size-3" />
          </button>
        }
      />
    </div>
  );
}

export function TaskCardPreview({
  task,
  orgSlug,
  columns,
  todayIso,
}: {
  task: ProjectTaskItem;
  orgSlug: string;
  columns: ProjectColumn[];
  todayIso: string;
}) {
  return (
    <div className="w-64 max-w-[80vw]">
      <TaskCardBody
        task={task}
        orgSlug={orgSlug}
        columns={columns}
        people={[]}
        teams={[]}
        todayIso={todayIso}
        canDelete={false}
        workflowAvailable={false}
        overlay
        dragHandle={
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center text-muted-foreground/50">
            <GripVerticalIcon className="size-3" />
          </span>
        }
      />
    </div>
  );
}

export function statusAccent(status: ProjectTaskStatus): string {
  switch (status) {
    case "doing":
      return "bg-sky-500";
    case "done":
      return "bg-emerald-500";
    default:
      return "bg-slate-400";
  }
}
