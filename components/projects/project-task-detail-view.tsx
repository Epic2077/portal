"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ArrowUpRightIcon } from "lucide-react";
import { toast } from "sonner";

import {
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/projects/project-badges";
import { buttonVariants } from "@/components/ui/button";
import { markProjectTaskActivityRead } from "@/lib/projects/collaboration-actions";
import type { ProjectTaskCollaborationData } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

import { TaskConversation } from "./projectTask/TaskConversation";
import { TaskDetailsSidebar } from "./projectTask/TaskDetailsSidebar";

export function ProjectTaskDetailView({
  data,
  orgSlug,
  presentation = "page",
}: {
  data: ProjectTaskCollaborationData;
  orgSlug: string;
  presentation?: "page" | "dialog";
}) {
  const markedReadForTask = useRef<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (
      !data.activityReadAvailable ||
      !data.task.hasUnreadActivity ||
      markedReadForTask.current === data.task.id
    ) {
      return;
    }

    markedReadForTask.current = data.task.id;
    let active = true;
    void markProjectTaskActivityRead(data.task.id)
      .then((result) => {
        if (!active) return;
        if (result?.error) {
          toast.error(result.error);
          return;
        }
        router.refresh();
      })
      .catch((error: unknown) => {
        console.error("markProjectTaskActivityRead failed", error);
        if (active) {
          toast.error("خوانده‌شدن فعالیت کار ثبت نشد. دوباره تلاش کنید.");
        }
      });

    return () => {
      active = false;
    };
  }, [
    data.activityReadAvailable,
    data.task.hasUnreadActivity,
    data.task.id,
    router,
  ]);

  const taskUrl = `/${orgSlug}/projects/${data.project.id}`;
  const isDialog = presentation === "dialog";

  return (
    <div
      className={cn(
        "space-y-4",
        isDialog
          ? "flex h-full min-h-0 flex-col space-y-0 p-3 sm:p-5"
          : "mx-auto max-w-6xl",
      )}
    >
      {!isDialog ? (
        <nav className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
          <Link
            href={`/${orgSlug}/projects`}
            className="transition-colors hover:text-foreground"
          >
            پروژه‌ها
          </Link>
          <span aria-hidden>/</span>
          <Link
            href={taskUrl}
            className="max-w-48 truncate transition-colors hover:text-foreground"
          >
            {data.project.name}
          </Link>
          <span aria-hidden>/</span>
          <span className="max-w-64 truncate text-foreground">
            {data.task.title}
          </span>
        </nav>
      ) : null}

      <div
        className={cn(
          "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]",
          isDialog &&
            "min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] items-stretch gap-3 lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-1",
        )}
      >
        <div
          className={cn(
            "min-w-0 space-y-3",
            isDialog &&
              "order-1 flex min-h-0 flex-col gap-3 space-y-0 lg:order-2",
          )}
        >
          <header
            className={cn(
              "rounded-2xl border bg-card p-4",
              isDialog && "shrink-0 ps-12",
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <TaskStatusBadge status={data.task.status} />
              <PriorityBadge priority={data.task.priority} />
              <span className="rounded-full border px-2 py-0.5 text-[9px] text-muted-foreground">
                {data.task.columnName}
              </span>
            </div>
            <h1 className="mt-2 text-lg font-bold tracking-tight sm:text-xl">
              {data.task.title}
            </h1>
            {data.task.description ? (
              <p className="mt-2 whitespace-pre-wrap text-[11px] leading-6 text-muted-foreground">
                {data.task.description}
              </p>
            ) : null}
            {!isDialog ? (
              <Link
                href={taskUrl}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "mt-3 h-8",
                )}
              >
                بازگشت به تخته
                <ArrowUpRightIcon className="size-3.5" />
              </Link>
            ) : null}
          </header>

          {!data.collaborationAvailable ? (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] leading-5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
              گفتگو و پیوست‌ها پس از اعمال مهاجرت{" "}
              <code>20261203190000_project_collaboration.sql</code> فعال
              می‌شوند.
            </p>
          ) : null}
          {!data.activityAvailable ? (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] leading-5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
              تاریخچه تغییرات پس از اعمال مهاجرت{" "}
              <code>20261203170000_project_workflow_analytics.sql</code> فعال
              می‌شود.
            </p>
          ) : null}

          <TaskConversation data={data} isDialog={isDialog} />
        </div>

        <TaskDetailsSidebar
          data={data}
          orgSlug={orgSlug}
          isDialog={isDialog}
        />
      </div>
    </div>
  );
}
