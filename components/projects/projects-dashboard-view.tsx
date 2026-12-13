import Link from "next/link";
import { BriefcaseIcon, PlusIcon } from "lucide-react";

import { ProjectTimerPanel } from "@/components/projects/project-timer-panel";
import { buttonVariants } from "@/components/ui/button";
import type { ProjectsDashboardData } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

import ProjectCard from "./project-dashboard/project-card";
import ProjectStats from "./project-dashboard/project-stats";
import ProjectHeader from "./project-dashboard/project-header";
import ProjectFilter from "./project-dashboard/project-filter";

export function ProjectsDashboardView({
  data,
  orgSlug,
}: {
  data: ProjectsDashboardData;
  orgSlug: string;
}) {
  return (
    <div className="space-y-6">
      <ProjectHeader orgSlug={orgSlug} />

      {!data.available ? (
        <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center">
          <BriefcaseIcon className="mx-auto size-8 text-muted-foreground" />
          <h2 className="mt-3 text-sm font-semibold">
            جدول پروژه‌ها هنوز ساخته نشده است
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            مهاجرت <code>20261203150000_projects_core.sql</code> را اعمال کنید.
          </p>
        </div>
      ) : (
        <>
          <ProjectTimerPanel
            timerAvailable={data.timerAvailable}
            timerProjects={data.timerProjects}
            activeTimer={data.activeTimer}
          />

          {/* project stats */}

          <ProjectStats data={data} />

          <ProjectFilter data={data} orgSlug={orgSlug} />

          {data.projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed bg-muted/20 p-10 text-center">
              <BriefcaseIcon className="mx-auto size-8 text-muted-foreground" />
              <h2 className="mt-3 text-sm font-semibold">
                پروژه‌ای با این فیلترها پیدا نشد
              </h2>
              <p className="mt-1 text-[11px] text-muted-foreground">
                فیلترها را پاک کنید یا یک پروژه جدید بسازید.
              </p>
              <Link
                href={`/${orgSlug}/projects/new`}
                className={cn(buttonVariants(), "mt-4")}
              >
                <PlusIcon className="size-3.5" />
                ساخت پروژه
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {data.projects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  orgSlug={orgSlug}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
