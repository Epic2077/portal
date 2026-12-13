import {
  AlertCircleIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  ClockIcon,
  ListTodoIcon,
} from "lucide-react";

import { JobsNavigation } from "@/components/projects/jobs-navigation";
import { ProjectTaskFilterPanel } from "@/components/projects/project-task-filter-panel";
import { StatsDisclosure } from "@/components/projects/stats-disclosure";
import {
  type MyTasksData,
  type ProjectTaskItem,
} from "@/lib/projects/types";
import StatCard from "./tasks/stat-card";
import MyTaskRow from "./tasks/my-task-row";
import MentionInbox from "./tasks/mention-box";
import TaskHeader from "./tasks/tasks-header";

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
      <TaskHeader orgSlug={orgSlug} />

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

          <ProjectTaskFilterPanel
            action={path}
            clearHref={path}
            filters={data.filters}
            assignees={data.assignees}
            scope={
              data.canUseTeamScope || data.canUseAllScope
                ? {
                    value: data.filters.scope,
                    defaultValue: "me",
                    options: [
                      { value: "me", label: "کارهای من" },
                      ...(data.canUseTeamScope
                        ? [{ value: "team", label: "تیم من" }]
                        : []),
                      ...(data.canUseAllScope
                        ? [{ value: "all", label: "همه" }]
                        : []),
                    ],
                  }
                : undefined
            }
            projects={{
              value: data.filters.project,
              options: data.projects,
            }}
          />

          {!data.workflowAvailable ? (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
              برای انتساب تیمی و ثبت زمان کار، مهاجرت{" "}
              <code>20261203170000_project_workflow_analytics.sql</code> را
              اعمال کنید.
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
                        filters={data.filters}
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
