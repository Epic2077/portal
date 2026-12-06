import Link from "next/link";
import {
  ArrowUpRightIcon,
  AlertCircleIcon,
  CalendarDaysIcon,
  CheckIcon,
  CheckCircle2Icon,
  ClockIcon,
  FilterIcon,
  ListTodoIcon,
  SearchIcon,
  AtSignIcon,
} from "lucide-react";

import { AdminForm } from "@/components/admin/admin-form";
import { FilterPanel } from "@/components/projects/adaptive-section";
import { JobsNavigation } from "@/components/projects/jobs-navigation";
import {
  PersonAvatar,
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/projects/project-badges";
import { TaskCommentsPreview } from "@/components/projects/task-comments-preview";
import { StatsDisclosure } from "@/components/projects/stats-disclosure";
import {
  TaskDeadlineBadge,
  TaskTimerControl,
} from "@/components/projects/task-time-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setProjectTaskStatus } from "@/lib/projects/actions";
import { markProjectTaskMentionsRead } from "@/lib/projects/collaboration-actions";
import {
  PROJECT_DUE_FILTER_LABELS,
  PROJECT_PRIORITIES,
  PROJECT_PRIORITY_LABELS,
  PROJECT_TASK_STATUS_LABELS,
  taskDueState,
  type MyTasksData,
  type ProjectTaskItem,
} from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const mentionDateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

function StatCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border bg-card p-2.5 sm:gap-3 sm:p-3">
      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-lg sm:size-8",
          tone,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-base font-bold tabular-nums sm:text-lg">
          {value}
        </span>
        <span className="block truncate text-[9px] text-muted-foreground sm:text-[10px]">
          {label}
        </span>
      </span>
    </div>
  );
}

function groupTasksByColumn(tasks: ProjectTaskItem[]) {
  const groups = new Map<string, ProjectTaskItem[]>();
  for (const task of tasks) {
    const columnTasks = groups.get(task.columnName) ?? [];
    columnTasks.push(task);
    groups.set(task.columnName, columnTasks);
  }

  return [...groups].map(([name, groupedTasks]) => ({
    name,
    tasks: groupedTasks,
  }));
}

function MyTaskRow({
  task,
  todayIso,
  orgSlug,
  workflowAvailable,
}: {
  task: ProjectTaskItem;
  todayIso: string;
  orgSlug: string;
  workflowAvailable: boolean;
}) {
  const done = task.status === "done";
  const dueState = taskDueState(task.dueDate, todayIso);
  const taskUrl = `/${orgSlug}/projects/${task.projectId}/tasks/${task.id}`;

  return (
    <article
      className={cn(
        "flex items-start gap-2.5 rounded-xl border bg-card p-3 transition-colors hover:border-primary/30",
        done && "border-emerald-300/60 bg-emerald-50/50 dark:border-emerald-400/20 dark:bg-emerald-400/5",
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
            href={`/${orgSlug}/projects/${task.projectId}`}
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

function MentionInbox({
  data,
  orgSlug,
}: {
  data: MyTasksData;
  orgSlug: string;
}) {
  if (!data.mentionNotificationsAvailable) {
    return (
      <p className="rounded-xl border border-dashed bg-muted/20 px-3 py-2 text-[10px] text-muted-foreground">
        صندوق منشن پس از اعمال مهاجرت{" "}
        <code>20261203190000_project_collaboration.sql</code> فعال می‌شود.
      </p>
    );
  }
  if (data.mentionNotifications.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-2xl border border-primary/20 bg-primary/[0.03]">
      <header className="flex flex-wrap items-center gap-2 border-b border-primary/10 px-3 py-2.5">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <AtSignIcon className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xs font-semibold">منشن‌های خوانده‌نشده</h2>
          <p className="text-[9px] text-muted-foreground">
            {data.mentionNotifications.length} اعلان اخیر
          </p>
        </div>
        <AdminForm
          action={markProjectTaskMentionsRead}
          submitLabel="علامت‌گذاری به‌عنوان خوانده‌شده"
          variant="outline"
          size="sm"
          className="shrink-0"
        >
          {null}
        </AdminForm>
      </header>

      <ul className="divide-y divide-border/70">
        {data.mentionNotifications.map((mention) => (
          <li key={mention.id}>
            <Link
              href={`/${orgSlug}/projects/${mention.projectId}/tasks/${mention.taskId}`}
              className="block px-3 py-2.5 transition-colors hover:bg-muted/50"
            >
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9px] text-muted-foreground">
                <span className="font-medium text-foreground">
                  {mention.authorName}
                </span>
                <span>در {mention.projectName}</span>
                <span className="ms-auto">
                  {mentionDateFormatter.format(new Date(mention.createdAt))}
                </span>
              </span>
              <span className="mt-1 block text-[10px] font-medium">
                {mention.taskTitle}
              </span>
              <span className="mt-0.5 block line-clamp-2 text-[10px] leading-5 text-muted-foreground">
                {mention.commentBody}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MyTasksView({
  data,
  orgSlug,
}: {
  data: MyTasksData;
  orgSlug: string;
}) {
  const path = `/${orgSlug}/tasks`;
  const taskGroups = groupTasksByColumn(data.tasks);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <ListTodoIcon className="size-5 text-primary" />
            کارهای من
          </h1>
          <p className="mt-1 hidden max-w-2xl text-xs leading-6 text-muted-foreground sm:block">
            همه کارهای پروژه‌ها در یک لیست؛ با فیلتر وضعیت، اولویت، مهلت و
            پروژه. مدیرها می‌توانند کارهای تیم و مدیرعامل همه کارها را ببیند.
          </p>
        </div>
        <Link
          href={`/${orgSlug}/projects`}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          بازگشت به پروژه‌ها
        </Link>
      </header>

      <JobsNavigation orgSlug={orgSlug} active="tasks" />

      {!data.available ? (
        <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center">
          <ListTodoIcon className="mx-auto size-8 text-muted-foreground" />
          <h2 className="mt-3 text-sm font-semibold">
            جدول کارها هنوز ساخته نشده است
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            مهاجرت <code>20261203150000_projects_core.sql</code> را اعمال کنید.
          </p>
        </div>
      ) : (
        <>
          <MentionInbox data={data} orgSlug={orgSlug} />

          <StatsDisclosure>
          <section className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            <StatCard
              label="کارهای باز"
              value={data.stats.open}
              icon={<ClockIcon className="size-4" />}
              tone="bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
            />
            <StatCard
              label="عقب‌افتاده"
              value={data.stats.overdue}
              icon={<AlertCircleIcon className="size-4" />}
              tone="bg-rose-100 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300"
            />
            <StatCard
              label="مهلت امروز"
              value={data.stats.today}
              icon={<CalendarDaysIcon className="size-4" />}
              tone="bg-sky-100 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
            />
            <StatCard
              label="انجام‌شده"
              value={data.stats.done}
              icon={<CheckCircle2Icon className="size-4" />}
              tone="bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
            />
          </section>
          </StatsDisclosure>

          <FilterPanel
            activeCount={
              (data.filters.q ? 1 : 0) +
              (data.filters.scope !== "me" ? 1 : 0) +
              (data.filters.status !== "all" ? 1 : 0) +
              (data.filters.priority !== "all" ? 1 : 0) +
              (data.filters.due !== "any" ? 1 : 0) +
              (data.filters.project !== "all" ? 1 : 0)
            }
          >
          <form
            method="get"
            action={path}
            className="flex flex-wrap items-end gap-2"
          >
            <label className="min-w-44 flex-1 space-y-1 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <SearchIcon className="size-3" />
                جستجو
              </span>
              <Input
                name="q"
                defaultValue={data.filters.q}
                placeholder="عنوان یا توضیح کار…"
                className="h-8"
              />
            </label>

            {data.canUseTeamScope || data.canUseAllScope ? (
              <label className="space-y-1 text-[10px] text-muted-foreground">
                <span>دامنه</span>
                <select
                  name="scope"
                  defaultValue={data.filters.scope}
                  className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="me">کارهای من</option>
                  {data.canUseTeamScope ? (
                    <option value="team">تیم من</option>
                  ) : null}
                  {data.canUseAllScope ? (
                    <option value="all">همه</option>
                  ) : null}
                </select>
              </label>
            ) : null}

            <label className="space-y-1 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <FilterIcon className="size-3" />
                وضعیت
              </span>
              <select
                name="status"
                defaultValue={data.filters.status}
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="all">همه</option>
                <option value="open">باز</option>
                <option value="todo">
                  {PROJECT_TASK_STATUS_LABELS.todo}
                </option>
                <option value="doing">
                  {PROJECT_TASK_STATUS_LABELS.doing}
                </option>
                <option value="done">
                  {PROJECT_TASK_STATUS_LABELS.done}
                </option>
              </select>
            </label>

            <label className="space-y-1 text-[10px] text-muted-foreground">
              <span>اولویت</span>
              <select
                name="priority"
                defaultValue={data.filters.priority}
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
                defaultValue={data.filters.due}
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
              <span>پروژه</span>
              <select
                name="project"
                defaultValue={data.filters.project}
                className="h-8 max-w-40 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="all">همه پروژه‌ها</option>
                {data.projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>

            <Button type="submit" size="sm" className="h-8">
              اعمال
            </Button>
            <Link
              href={path}
              className="pb-1.5 text-[10px] text-muted-foreground hover:text-foreground"
            >
              پاک کردن
            </Link>
          </form>
          </FilterPanel>

          {!data.workflowAvailable ? (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
              برای انتساب تیمی و ثبت زمان کار، مهاجرت
              {" "}
              <code>20261203170000_project_workflow_analytics.sql</code>
              {" "}
              را اعمال کنید.
            </p>
          ) : null}
          {!data.unreadActivityAvailable ? (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
              نشانگر فعالیت‌های جدید پس از اعمال مهاجرت{" "}
              <code>20261203200000_project_activity_analytics.sql</code> فعال
              می‌شود.
            </p>
          ) : null}

          {data.tasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-muted/20 p-10 text-center">
              <CheckCircle2Icon className="mx-auto size-8 text-muted-foreground" />
              <h2 className="mt-3 text-sm font-semibold">
                کاری با این فیلترها پیدا نشد
              </h2>
              <p className="mt-1 text-[11px] text-muted-foreground">
                فیلترها را تغییر دهید یا از صفحه پروژه یک کار جدید اضافه کنید.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">کارها به تفکیک ستون</h2>
                <span className="text-[10px] text-muted-foreground">
                  {taskGroups.length} ستون
                </span>
              </div>
              {taskGroups.map((group) => (
                <section key={group.name} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2">
                    <h3 className="text-xs font-semibold">{group.name}</h3>
                    <span className="rounded-full bg-background px-2 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                      {group.tasks.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {group.tasks.map((task) => (
                      <MyTaskRow
                        key={task.id}
                        task={task}
                        todayIso={data.todayIso}
                        orgSlug={orgSlug}
                        workflowAvailable={data.workflowAvailable}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
