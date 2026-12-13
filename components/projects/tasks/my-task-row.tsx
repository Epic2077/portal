import { AdminForm } from "@/components/admin/admin-form";
import { setProjectTaskStatus } from "@/lib/projects/actions";
import {
  PROJECT_TASK_STATUS_LABELS,
  ProjectTaskItem,
  ProjectTaskFilters,
  taskDueState,
} from "@/lib/projects/types";
import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Link from "next/link";
import {
  PersonAvatar,
  PriorityBadge,
  TaskStatusBadge,
} from "../project-badges";
import { TaskDeadlineBadge, TaskTimerControl } from "../task-time-controls";
import { TaskCommentsPreview } from "../task-comments-preview";
import { cn } from "cn";
import { createProjectTaskFilterParams } from "@/lib/projects/task-filters";

export default function MyTaskRow({
  task,
  todayIso,
  orgSlug,
  workflowAvailable,
  filters,
}: {
  task: ProjectTaskItem;
  todayIso: string;
  orgSlug: string;
  workflowAvailable: boolean;
  filters: ProjectTaskFilters;
}) {
  const done = task.status === "done";
  const dueState = taskDueState(task.dueDate, todayIso);
  const taskUrl = `/${orgSlug}/projects/${task.projectId}/tasks/${task.id}`;
  const boardParams = createProjectTaskFilterParams(filters);
  const boardUrl = `/${orgSlug}/projects/${task.projectId}${
    boardParams.size ? `?${boardParams.toString()}` : ""
  }`;

  return (
    <article
      className={cn(
        "flex items-start gap-2.5 rounded-xl border bg-card p-3 transition-colors hover:border-primary/30",
        done &&
          "border-emerald-300/60 bg-emerald-50/50 dark:border-emerald-400/20 dark:bg-emerald-400/5",
        !done &&
          dueState === "overdue" &&
          "border-rose-400/70 bg-rose-50/40 dark:border-rose-400/30 dark:bg-rose-400/5",
        !done &&
          (dueState === "today" || dueState === "soon") &&
          "border-amber-300/70 bg-amber-50/30 dark:border-amber-400/25 dark:bg-amber-400/5",
      )}
    >
      <AdminForm
        action={setProjectTaskStatus}
        hideSubmit
        className="mt-0.5 inline-flex"
      >
        <input type="hidden" name="id" value={task.id} />
        <input type="hidden" name="status" value={done ? "todo" : "done"} />
        <button
          type="submit"
          aria-label={done ? "بازگرداندن" : "انجام شد"}
          className={cn(
            "flex size-5 items-center justify-center rounded-md border transition-colors",
            done
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-input bg-background text-transparent hover:border-emerald-500 hover:text-emerald-600",
          )}
        >
          <CheckIcon className="size-3.5" />
        </button>
      </AdminForm>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-xs font-semibold">
                <Link
                  href={taskUrl}
                  className={cn(
                    "transition-colors hover:text-primary",
                    done && "text-muted-foreground line-through",
                  )}
                >
                  {task.title}
                </Link>
              </h3>
              {task.hasUnreadActivity ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[8px] font-medium text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">
                  <span className="size-1 rounded-full bg-amber-600 dark:bg-amber-300" />
                  فعالیت جدید
                </span>
              ) : null}
              <Link
                href={taskUrl}
                aria-label={`جزئیات کار ${task.title}`}
                title="جزئیات کار"
                className="inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-medium text-primary transition-colors hover:bg-primary/5"
              >
                <ArrowUpRightIcon className="size-3" />
                جزئیات
              </Link>
            </div>
            {task.description ? (
              <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                {task.description}
              </p>
            ) : null}
          </div>
          <Link
            href={boardUrl}
            className="flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: task.projectColor ?? "#64748b" }}
            />
            {task.projectName ?? "پروژه"}
          </Link>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
          <TaskStatusBadge status={task.status} />
          {task.columnName !== PROJECT_TASK_STATUS_LABELS[task.status] ? (
            <span className="rounded-full border px-1.5 py-0.5 text-[9px]">
              {task.columnName}
            </span>
          ) : null}
          <PriorityBadge priority={task.priority} />
          <TaskDeadlineBadge
            dueDate={task.dueDate}
            dueTime={task.dueTime}
            todayIso={todayIso}
          />
          {task.assignees.length > 0 ? (
            <span className="flex items-center gap-1">
              {task.assignees.slice(0, 2).map((assignee) =>
                assignee.kind === "user" ? (
                  <span
                    key={`user-${assignee.id}`}
                    className="inline-flex items-center gap-1"
                  >
                    <PersonAvatar
                      name={assignee.name}
                      className="size-4 text-[8px]"
                    />
                    {assignee.name}
                  </span>
                ) : (
                  <span
                    key={`team-${assignee.id}`}
                    className="rounded-full bg-muted px-1.5 py-0.5"
                  >
                    تیم {assignee.name}
                  </span>
                ),
              )}
            </span>
          ) : (
            <span>بدون مسئول</span>
          )}
        </div>

        {workflowAvailable ? (
          <div className="mt-2">
            <TaskTimerControl
              taskId={task.id}
              trackedSeconds={task.trackedSeconds}
              activeTimerStartedAt={task.activeTimerStartedAt}
              done={done}
            />
          </div>
        ) : null}

        <details className="mt-2 rounded-lg border bg-background/70">
          <summary className="cursor-pointer list-none px-2 py-1.5 text-[9px] text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            جزئیات بیشتر
          </summary>
          <div className="space-y-1.5 border-t px-2 py-1.5">
            <p className="whitespace-pre-wrap text-[10px] leading-5 text-muted-foreground">
              {task.description || "توضیحی برای این کار ثبت نشده است."}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[9px] text-muted-foreground">
                ثبت‌کننده: {task.createdByName ?? "—"}
              </span>
            </div>
          </div>
        </details>
        <div className="mt-2">
          {task.commentCount > 0 ? (
            <TaskCommentsPreview
              key={`${task.id}-${task.hasUnreadActivity}`}
              taskId={task.id}
              commentCount={task.commentCount}
              recentComments={task.recentComments}
              hasUnreadActivity={task.hasUnreadActivity}
            />
          ) : null}
        </div>
      </div>
    </article>
  );
}
