"use client";

import { useEffect, useRef, useState } from "react";
import {
  BriefcaseIcon,
  Clock3Icon,
  ListTodoIcon,
  Loader2Icon,
  PlayIcon,
  SquareIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  getProjectTimerPickerDataAction,
  startProjectTaskTimer,
  stopProjectTaskTimer,
} from "@/lib/projects/actions";
import { formatProjectDuration } from "@/lib/projects/format-duration";
import type {
  ProjectActiveTimer,
  ProjectTimerPickerData,
  ProjectTimerProject,
} from "@/lib/projects/types";

function activeTimerKey(timer: ProjectActiveTimer | null): string {
  return timer
    ? `${timer.projectId}:${timer.taskId}:${timer.startedAt}`
    : "none";
}

export function ProjectTimerPanel({
  timerAvailable,
  timerProjects,
  activeTimer: initialActiveTimer,
}: {
  timerAvailable: boolean;
  timerProjects: ProjectTimerProject[];
  activeTimer: ProjectActiveTimer | null;
}) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [projectData, setProjectData] = useState<ProjectTimerPickerData | null>(
    null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState(false);
  const [loadingProject, setLoadingProject] = useState(false);
  const [pendingAction, setPendingAction] = useState<"start" | "stop" | null>(
    null,
  );
  const [now, setNow] = useState<number | null>(null);
  const [timerOverride, setTimerOverride] = useState<{
    baseKey: string;
    value: ProjectActiveTimer | null;
  } | null>(null);
  const requestSequence = useRef(0);

  useEffect(() => {
    const initialTick = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(interval);
    };
  }, []);

  const currentActiveTimer =
    timerOverride?.baseKey === activeTimerKey(initialActiveTimer)
      ? timerOverride.value
      : initialActiveTimer;
  const selectedProject = timerProjects.find(
    (project) => project.id === selectedProjectId,
  );
  const selectedTask = projectData?.tasks.find(
    (task) => task.id === selectedTaskId,
  );
  const activeStartedAt = currentActiveTimer
    ? Date.parse(currentActiveTimer.startedAt)
    : null;
  const activeElapsedSeconds =
    activeStartedAt !== null && now !== null
      ? Math.max(0, Math.floor((now - activeStartedAt) / 1000))
      : 0;
  const summary = projectData?.summary ?? null;
  const summaryTotalSeconds = summary
    ? summary.totalSeconds +
      (now === null
        ? 0
        : Math.max(
            0,
            Math.floor((now - Date.parse(summary.calculatedAt)) / 1000),
          ) * summary.activeTimerCount)
    : null;

  async function handleProjectChange(projectId: string) {
    setSelectedProjectId(projectId);
    setSelectedTaskId("");
    setProjectData(null);
    setLoadError(null);
    setSummaryError(false);
    const requestId = ++requestSequence.current;

    if (!projectId) {
      setLoadingProject(false);
      return;
    }

    setLoadingProject(true);
    try {
      const result = await getProjectTimerPickerDataAction(projectId);
      if (requestId !== requestSequence.current) return;
      if (result.error || !result.data) {
        setLoadError(result.error ?? "بارگذاری پروژه ممکن نشد.");
        return;
      }

      setProjectData(result.data);
      if (
        currentActiveTimer?.projectId === projectId &&
        result.data.tasks.some((task) => task.id === currentActiveTimer.taskId)
      ) {
        setSelectedTaskId(currentActiveTimer.taskId);
      }
    } catch (error) {
      if (requestId !== requestSequence.current) return;
      setLoadError(
        error instanceof Error
          ? error.message
          : "بارگذاری کارهای پروژه ممکن نشد.",
      );
    } finally {
      if (requestId === requestSequence.current) {
        setLoadingProject(false);
      }
    }
  }

  async function refreshProjectData(projectId: string) {
    const result = await getProjectTimerPickerDataAction(projectId);
    if (result.error || !result.data) {
      throw new Error(result.error ?? "به‌روزرسانی اطلاعات پروژه ممکن نشد.");
    }
    setProjectData(result.data);
    setSummaryError(false);
  }

  async function startSelectedTimer() {
    if (!selectedProject || !selectedTask) return;
    setPendingAction("start");
    try {
      const result = await startProjectTaskTimer(selectedTask.id);
      if (result.error || !result.startedAt) {
        throw new Error(result.error ?? "شروع زمان‌سنج ممکن نشد.");
      }

      setTimerOverride({
        baseKey: activeTimerKey(initialActiveTimer),
        value: {
          taskId: selectedTask.id,
          taskTitle: selectedTask.title,
          projectId: selectedProject.id,
          projectName: selectedProject.name,
          startedAt: result.startedAt,
        },
      });
      toast.success("زمان‌سنج شروع شد.");

      try {
        await refreshProjectData(selectedProject.id);
      } catch (error) {
        console.error("ProjectTimerPanel summary refresh failed", error);
        setSummaryError(true);
        toast.error("زمان‌سنج شروع شد، اما مجموع زمان به‌روز نشد.");
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "شروع زمان‌سنج ممکن نشد.",
      );
    } finally {
      setPendingAction(null);
    }
  }

  async function stopActiveTimer() {
    if (!currentActiveTimer) return;
    setPendingAction("stop");
    try {
      const result = await stopProjectTaskTimer(currentActiveTimer.taskId);
      if (result.error || result.elapsedSeconds === undefined) {
        throw new Error(result.error ?? "توقف زمان‌سنج ممکن نشد.");
      }

      setTimerOverride({
        baseKey: activeTimerKey(initialActiveTimer),
        value: null,
      });
      toast.success("زمان‌سنج متوقف شد.");

      if (currentActiveTimer.projectId === selectedProjectId) {
        try {
          await refreshProjectData(currentActiveTimer.projectId);
        } catch (error) {
          console.error("ProjectTimerPanel summary refresh failed", error);
          setSummaryError(true);
          toast.error("زمان‌سنج متوقف شد، اما مجموع زمان به‌روز نشد.");
        }
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "توقف زمان‌سنج ممکن نشد.",
      );
    } finally {
      setPendingAction(null);
    }
  }

  const selectedTaskIsRunning =
    Boolean(selectedTask) && currentActiveTimer?.taskId === selectedTask?.id;

  return (
    <section className="overflow-hidden rounded-2xl border bg-gradient-to-br from-card via-card to-primary/[0.04] p-3 shadow-sm sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Clock3Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">زمان‌سنج پروژه</h2>
            <p className="mt-0.5 text-[10px] text-muted-foreground sm:text-xs">
              مجموع زمان ثبت‌شده برای همه اعضای پروژه
            </p>
          </div>
        </div>

        <div
          className="flex min-w-40 items-center justify-between gap-3 rounded-xl border bg-background/70 px-3 py-2 sm:min-w-48 sm:justify-end sm:gap-4"
          aria-live="polite"
        >
          <span className="min-w-0 truncate text-[10px] text-muted-foreground">
            {selectedProject
              ? `مجموع ${selectedProject.name}`
              : "زمان کل پروژه"}
          </span>
          <span className="text-base font-bold tabular-nums text-primary">
            {summaryError
              ? "—"
              : summaryTotalSeconds === null
                ? "—"
                : formatProjectDuration(summaryTotalSeconds)}
          </span>
        </div>
      </div>

      {!timerAvailable ? (
        <p className="mt-3 rounded-xl border border-dashed bg-muted/30 px-3 py-2 text-[10px] leading-5 text-muted-foreground">
          زمان‌سنج‌ها هنوز فعال نیستند. مهاجرت{" "}
          <code>20261203170000_project_workflow_analytics.sql</code> را اعمال
          کنید.
        </p>
      ) : (
        <>
          {currentActiveTimer ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/[0.04] px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[11px] font-medium">
                  <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                  زمان‌سنج فعال
                </p>
                <p className="mt-1 truncate text-[10px] text-muted-foreground">
                  {currentActiveTimer.projectName} ·{" "}
                  {currentActiveTimer.taskTitle}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-primary">
                {formatProjectDuration(activeElapsedSeconds)}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8"
                onClick={stopActiveTimer}
                disabled={pendingAction !== null}
              >
                {pendingAction === "stop" ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <SquareIcon className="size-3 fill-current" />
                )}
                توقف
              </Button>
            </div>
          ) : null}

          <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <BriefcaseIcon className="size-3" />
                  پروژه
                </span>
                <select
                  value={selectedProjectId}
                  onChange={(event) =>
                    void handleProjectChange(event.currentTarget.value)
                  }
                  disabled={pendingAction !== null || timerProjects.length === 0}
                  className="h-9 w-full rounded-lg border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">انتخاب پروژه</option>
                  {timerProjects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <ListTodoIcon className="size-3" />
                  کار باز
                </span>
                <select
                  value={selectedTaskId}
                  onChange={(event) => setSelectedTaskId(event.currentTarget.value)}
                  disabled={
                    !projectData ||
                    loadingProject ||
                    pendingAction !== null ||
                    projectData.tasks.length === 0
                  }
                  className="h-9 w-full rounded-lg border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">
                    {loadingProject
                      ? "در حال بارگذاری کارها…"
                      : !selectedProjectId
                        ? "ابتدا پروژه را انتخاب کنید"
                        : projectData?.tasks.length
                          ? "انتخاب کار"
                          : "کاری برای انتخاب نیست"}
                  </option>
                  {projectData?.tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <Button
              type="button"
              className="h-9 w-full sm:w-auto sm:min-w-36"
              onClick={startSelectedTimer}
              disabled={
                !selectedTask ||
                loadingProject ||
                pendingAction !== null ||
                selectedTaskIsRunning
              }
            >
              {pendingAction === "start" ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <PlayIcon className="size-3.5 fill-current" />
              )}
              {selectedTaskIsRunning
                ? "این کار در حال ثبت است"
                : "شروع زمان‌سنج"}
            </Button>
          </div>

          {currentActiveTimer &&
          selectedTask &&
          currentActiveTimer.taskId !== selectedTask.id ? (
            <p className="mt-2 text-[10px] text-muted-foreground">
              با شروع این کار، زمان‌سنج فعال فعلی جابه‌جا می‌شود.
            </p>
          ) : null}

          {loadingProject ? (
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Loader2Icon className="size-3 animate-spin" />
              در حال بارگذاری کارهای پروژه…
            </p>
          ) : null}
          {loadError ? (
            <p role="alert" className="mt-2 text-[10px] text-destructive">
              {loadError}
            </p>
          ) : null}
          {projectData && projectData.taskCount > projectData.tasks.length ? (
            <p className="mt-2 text-[10px] text-muted-foreground">
              فهرست انتخاب به ۳۰۰ کار باز اخیر محدود شده است.
            </p>
          ) : null}
          {projectData && projectData.tasks.length === 0 && !loadingProject ? (
            <p className="mt-2 text-[10px] text-muted-foreground">
              این پروژه کار بازی برای شروع زمان‌سنج ندارد.
            </p>
          ) : null}
          {projectData && summary === null && !summaryError ? (
            <p className="mt-2 text-[10px] text-muted-foreground">
              برای نمایش مجموع زمان، مهاجرت{" "}
              <code>20261203180000_project_timer_summary.sql</code> را اعمال
              کنید.
            </p>
          ) : null}
          {summaryError ? (
            <p role="status" className="mt-2 text-[10px] text-destructive">
              مجموع زمان به‌روز نشد. صفحه را تازه‌سازی کنید.
            </p>
          ) : null}
          {timerProjects.length === 0 && !currentActiveTimer ? (
            <p className="mt-2 text-[10px] text-muted-foreground">
              پروژه فعالی برای ثبت زمان وجود ندارد.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
