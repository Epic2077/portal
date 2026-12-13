import { ChevronDownIcon, UsersIcon } from "lucide-react";

import { ProjectColumnsManager } from "@/components/projects/project-columns-manager";
import { ProjectBoard } from "@/components/projects/project-board";

import type { ProjectDetail, ProjectTaskFilters } from "@/lib/projects/types";
import MembersCard from "./project-detail/member-card";
import ProgressSummary from "./project-detail/progress-summary";
import { ProjectSettingsCard } from "./project-detail/project-setting-card";
import ProjectDetailHeader from "./project-detail/project-view-header";

export function ProjectDetailView({
  detail,
  orgSlug,
  filters,
}: {
  detail: ProjectDetail;
  orgSlug: string;
  filters: ProjectTaskFilters;
}) {
  const total = detail.tasks.length;
  const done = detail.tasks.filter((task) => task.status === "done").length;
  const open = total - done;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const defaultAssigneeId = detail.assignablePeople.some(
    (person) => person.id === detail.viewerId,
  )
    ? detail.viewerId
    : "";

  return (
    <div className="space-y-4">
      <ProjectDetailHeader
        detail={detail}
        done={done}
        orgSlug={orgSlug}
        filters={filters}
        percent={percent}
        total={total}
      />

      {detail.project.status === "archived" ? (
        <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
          این پروژه بایگانی شده است.
          {detail.canManage
            ? " برای مدیریت کامل، از بخش «جزئیات پروژه» آن را از بایگانی خارج کنید."
            : ""}
        </p>
      ) : null}

      {!detail.workflowAvailable ? (
        <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
          برای ستون‌های سفارشی، انتساب تیمی و زمان‌سنج، مهاجرت{" "}
          <code>20261203170000_project_workflow_analytics.sql</code> را اعمال
          کنید.
        </p>
      ) : null}
      {!detail.unreadActivityAvailable ? (
        <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
          نشانگر فعالیت‌های جدید پس از اعمال مهاجرت{" "}
          <code>20261203200000_project_activity_analytics.sql</code> فعال
          می‌شود.
        </p>
      ) : null}

      <ProjectBoard
        projectId={detail.project.id}
        orgSlug={orgSlug}
        columns={detail.columns}
        tasks={detail.tasks}
        people={detail.assignablePeople}
        teams={detail.assignableTeams}
        defaultAssigneeId={defaultAssigneeId}
        todayIso={detail.todayIso}
        canManage={detail.canManage}
        viewerId={detail.viewerId}
        workflowAvailable={detail.workflowAvailable}
        filters={filters}
      />

      <details
        id="project-details"
        className="group overflow-hidden rounded-2xl border bg-card"
      >
        <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
          <UsersIcon className="size-4 text-muted-foreground" />
          <span className="text-xs font-semibold">جزئیات پروژه</span>
          <span className="hidden text-[10px] text-muted-foreground sm:inline">
            اعضا، پیشرفت و تنظیمات
          </span>
          <ChevronDownIcon className="ms-auto size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>

        <div className="grid gap-3 border-t p-3 lg:grid-cols-2">
          <MembersCard detail={detail} />
          <div className="space-y-3">
            <ProjectColumnsManager detail={detail} />
            <ProgressSummary
              done={done}
              open={open}
              total={total}
              members={detail.project.memberCount}
            />
            <ProjectSettingsCard detail={detail} />
          </div>
        </div>
      </details>
    </div>
  );
}
