"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIcon,
  ArrowUpRightIcon,
  AtSignIcon,
  CalendarDaysIcon,
  FileTextIcon,
  MessageSquareTextIcon,
  PaperclipIcon,
  SendIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { toast } from "sonner";

import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import {
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/projects/project-badges";
import { TaskDeadlineBadge } from "@/components/projects/task-time-controls";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  addProjectTaskComment,
  createProjectTaskAttachmentUploadTarget,
  deleteProjectTaskAttachment,
  markProjectTaskActivityRead,
  registerProjectTaskAttachment,
} from "@/lib/projects/collaboration-actions";
import {
  MAX_PROJECT_TASK_ATTACHMENTS,
  MAX_PROJECT_TASK_ATTACHMENT_BYTES,
  PROJECT_TASK_ATTACHMENT_BUCKET,
  PROJECT_TASK_ATTACHMENT_MIME_TYPES,
  PROJECT_TASK_STATUS_LABELS,
  type ProjectTaskActivityItem,
  type ProjectTaskCollaborationData,
} from "@/lib/projects/types";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type CollaborationTab = "comments" | "attachments" | "activity";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

const EVENT_LABELS: Record<string, string> = {
  task_created: "کار را ایجاد کرد",
  task_backfilled: "کار به سامانه افزوده شد",
  task_deleted: "کار را حذف کرد",
  task_updated: "جزئیات کار را ویرایش کرد",
  priority_changed: "اولویت کار را تغییر داد",
  assignee_changed: "مسئول کار را تغییر داد",
  assignee_added: "همکار را به کار افزود",
  assignee_removed: "همکار را از کار برداشت",
  deadline_changed: "مهلت کار را تغییر داد",
  timer_started: "زمان‌سنج کار را شروع کرد",
  timer_stopped: "زمان‌سنج کار را متوقف کرد",
  attachment_added: "پیوست افزود",
  attachment_removed: "پیوست را حذف کرد",
  comment_added: "نظر ثبت کرد",
};

function activityDescription(event: ProjectTaskActivityItem): string {
  if (event.eventType === "task_moved") {
    const from =
      event.fromColumnName ??
      (event.fromStatus ? PROJECT_TASK_STATUS_LABELS[event.fromStatus] : null);
    const to =
      event.toColumnName ??
      (event.toStatus ? PROJECT_TASK_STATUS_LABELS[event.toStatus] : null);
    return from && to
      ? `کار را از «${from}» به «${to}» منتقل کرد`
      : "وضعیت یا ستون کار را تغییر داد";
  }

  return EVENT_LABELS[event.eventType] ?? "تغییری در کار ثبت کرد";
}

function formatFileSize(sizeBytes: number): string {
  if (sizeBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(sizeBytes / 1024)).toLocaleString("fa-IR")} کیلوبایت`;
  }
  return `${(sizeBytes / (1024 * 1024)).toLocaleString("fa-IR", {
    maximumFractionDigits: 1,
  })} مگابایت`;
}

export function ProjectTaskDetailView({
  data,
  orgSlug,
  presentation = "page",
}: {
  data: ProjectTaskCollaborationData;
  orgSlug: string;
  presentation?: "page" | "dialog";
}) {
  const [activeTab, setActiveTab] = useState<CollaborationTab>("comments");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const markedReadForTask = useRef<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (
      !data.activityReadAvailable ||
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
  }, [data.activityReadAvailable, data.task.id, router]);

  async function uploadAttachments() {
    if (selectedFiles.length === 0) {
      setUploadError("ابتدا یک یا چند فایل انتخاب کنید.");
      return;
    }
    if (data.attachments.length + selectedFiles.length > MAX_PROJECT_TASK_ATTACHMENTS) {
      setUploadError(
        `برای هر کار حداکثر ${MAX_PROJECT_TASK_ATTACHMENTS} پیوست می‌توانید ثبت کنید.`,
      );
      return;
    }

    const supportedTypes = new Set<string>(PROJECT_TASK_ATTACHMENT_MIME_TYPES);
    const invalidFile = selectedFiles.find(
      (file) =>
        !supportedTypes.has(file.type) ||
        file.size <= 0 ||
        file.size > MAX_PROJECT_TASK_ATTACHMENT_BYTES,
    );
    if (invalidFile) {
      setUploadError(
        `نوع یا حجم فایل «${invalidFile.name}» پشتیبانی نمی‌شود. سقف حجم هر فایل ۵ مگابایت است.`,
      );
      return;
    }

    setUploading(true);
    setUploadError(null);
    const supabase = createBrowserClient();
    let uploadedCount = 0;

    try {
      for (const file of selectedFiles) {
        const target = await createProjectTaskAttachmentUploadTarget({
          taskId: data.task.id,
          name: file.name,
          mime: file.type,
          size: file.size,
        });
        if ("error" in target) {
          throw new Error(target.error);
        }

        const { error: uploadErrorResult } = await supabase.storage
          .from(PROJECT_TASK_ATTACHMENT_BUCKET)
          .uploadToSignedUrl(target.path, target.token, file, {
            contentType: file.type,
          });
        if (uploadErrorResult) {
          throw new Error(`بارگذاری «${file.name}» انجام نشد.`);
        }

        const result = await registerProjectTaskAttachment({
          taskId: data.task.id,
          name: file.name,
          mime: file.type,
          size: file.size,
          path: target.path,
        });
        if (result?.error) {
          throw new Error(result.error);
        }
        uploadedCount += 1;
      }

      setSelectedFiles([]);
      if (fileInput.current) fileInput.current.value = "";
      toast.success("پیوست‌ها با موفقیت اضافه شدند.");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "بارگذاری پیوست ممکن نشد.";
      if (uploadedCount > 0) {
        setSelectedFiles([]);
        if (fileInput.current) fileInput.current.value = "";
        router.refresh();
      }
      const errorMessage =
        uploadedCount > 0
          ? `${message} ${uploadedCount} فایل پیش از خطا با موفقیت اضافه شد.`
          : message;
      setUploadError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setUploading(false);
    }
  }

  const taskUrl = `/${orgSlug}/projects/${data.project.id}`;

  return (
    <div
      className={cn(
        "space-y-4",
        presentation === "dialog"
          ? "p-4 pt-12 sm:p-6 sm:pt-12"
          : "mx-auto max-w-5xl",
      )}
    >
      {presentation === "page" ? (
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

      <header className="rounded-2xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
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
            <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-muted-foreground">
              {data.task.description || "برای این کار توضیحی ثبت نشده است."}
            </p>
          </div>
          {presentation === "page" ? (
            <Link
              href={taskUrl}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-8",
              )}
            >
              بازگشت به تخته
              <ArrowUpRightIcon className="size-3.5" />
            </Link>
          ) : null}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-3 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CalendarDaysIcon className="size-3" />
            {data.task.dueDate ? (
              <>
                مهلت:
                <TaskDeadlineBadge
                  dueDate={data.task.dueDate}
                  dueTime={data.task.dueTime}
                  todayIso={data.todayIso}
                />
              </>
            ) : (
              "بدون مهلت"
            )}
          </span>
          <span>ثبت‌کننده: {data.task.createdByName}</span>
          <span>
            ایجاد: {dateFormatter.format(new Date(data.task.createdAt))}
          </span>
        </div>
      </header>

      {!data.collaborationAvailable ? (
        <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] leading-5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
          گفتگو و پیوست‌ها پس از اعمال مهاجرت{" "}
          <code>20261203190000_project_collaboration.sql</code> فعال می‌شوند.
        </p>
      ) : null}
      {!data.activityAvailable ? (
        <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] leading-5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
          تاریخچه تغییرات پس از اعمال مهاجرت{" "}
          <code>20261203170000_project_workflow_analytics.sql</code> فعال می‌شود.
        </p>
      ) : null}

      <section className="overflow-hidden rounded-2xl border bg-card">
        <div
          role="tablist"
          aria-label="بخش‌های کار"
          className="flex overflow-x-auto border-b px-2 pt-2"
        >
          <button
            type="button"
            role="tab"
            id="task-comments-tab"
            aria-selected={activeTab === "comments"}
            aria-controls="task-comments-panel"
            onClick={() => setActiveTab("comments")}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-[10px] transition-colors",
              activeTab === "comments"
                ? "border-primary font-semibold text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <MessageSquareTextIcon className="size-3.5" />
            گفتگو و به‌روزرسانی
            <span className="rounded-full bg-muted px-1.5 py-0.5 tabular-nums">
              {data.comments.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            id="task-attachments-tab"
            aria-selected={activeTab === "attachments"}
            aria-controls="task-attachments-panel"
            onClick={() => setActiveTab("attachments")}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-[10px] transition-colors",
              activeTab === "attachments"
                ? "border-primary font-semibold text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <PaperclipIcon className="size-3.5" />
            پیوست‌ها
            <span className="rounded-full bg-muted px-1.5 py-0.5 tabular-nums">
              {data.attachments.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            id="task-activity-tab"
            aria-selected={activeTab === "activity"}
            aria-controls="task-activity-panel"
            onClick={() => setActiveTab("activity")}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-[10px] transition-colors",
              activeTab === "activity"
                ? "border-primary font-semibold text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <ActivityIcon className="size-3.5" />
            تاریخچه
            <span className="rounded-full bg-muted px-1.5 py-0.5 tabular-nums">
              {data.activity.length}
            </span>
          </button>
        </div>

        {activeTab === "comments" ? (
          <div
            role="tabpanel"
            id="task-comments-panel"
            aria-labelledby="task-comments-tab"
            className="space-y-4 p-3 sm:p-4"
          >
            {data.collaborationAvailable ? (
              <>
                <AdminForm
                  action={addProjectTaskComment}
                  submitLabel="ثبت نظر"
                  size="sm"
                  className="space-y-2 rounded-xl border bg-muted/10 p-3"
                >
                  <input type="hidden" name="task_id" value={data.task.id} />
                  <label className="block space-y-1 text-[10px] text-muted-foreground">
                    <span>نظر یا به‌روزرسانی</span>
                    <textarea
                      name="body"
                      rows={3}
                      required
                      maxLength={4000}
                      placeholder="پیام خود را بنویسید…"
                      className="w-full resize-y rounded-lg border border-input bg-background px-2.5 py-2 text-xs leading-5 text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  </label>

                  {data.mentionablePeople.length > 0 ? (
                    <details className="rounded-lg border bg-background">
                      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2.5 py-2 text-[10px] text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                        <AtSignIcon className="size-3" />
                        اطلاع‌رسانی به همکاران
                        <span className="ms-auto text-[9px]">
                          حداکثر ۲۰ نفر
                        </span>
                      </summary>
                      <div className="grid max-h-40 gap-1 overflow-y-auto border-t p-2 sm:grid-cols-2">
                        {data.mentionablePeople.map((person) => (
                          <label
                            key={person.id}
                            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[10px] hover:bg-muted"
                          >
                            <input
                              type="checkbox"
                              name="mentioned_user_ids"
                              value={person.id}
                              className="size-3.5 accent-primary"
                            />
                            <span className="truncate">{person.fullName}</span>
                          </label>
                        ))}
                      </div>
                    </details>
                  ) : null}

                  <span className="inline-flex items-center gap-1 text-[9px] text-muted-foreground">
                    <SendIcon className="size-3" />
                    همکاران انتخاب‌شده اعلان دریافت می‌کنند.
                  </span>
                </AdminForm>

                {data.comments.length === 0 ? (
                  <div className="rounded-xl border border-dashed px-4 py-8 text-center">
                    <MessageSquareTextIcon className="mx-auto size-5 text-muted-foreground" />
                    <p className="mt-2 text-[10px] text-muted-foreground">
                      هنوز نظری ثبت نشده است. گفتگو را از همین‌جا شروع کنید.
                    </p>
                  </div>
                ) : (
                  <ol className="space-y-2.5">
                    {data.comments.map((comment) => (
                      <li
                        key={comment.id}
                        className="rounded-xl border px-3 py-2.5"
                      >
                        <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[10px] font-semibold">
                            {comment.authorName}
                          </span>
                          <time
                            dateTime={comment.createdAt}
                            className="text-[9px] text-muted-foreground"
                          >
                            {dateFormatter.format(new Date(comment.createdAt))}
                          </time>
                        </header>
                        <p className="mt-1.5 whitespace-pre-wrap break-words text-[11px] leading-6">
                          {comment.body}
                        </p>
                        {comment.mentionedPeople.length > 0 ? (
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            <AtSignIcon className="size-3 text-muted-foreground" />
                            {comment.mentionedPeople.map((person) => (
                              <span
                                key={person.id}
                                className="rounded-full bg-primary/10 px-2 py-0.5 text-[9px] text-primary"
                              >
                                {person.fullName}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                )}
              </>
            ) : (
              <p className="py-6 text-center text-[10px] text-muted-foreground">
                گفتگو پس از اعمال مهاجرت همکاری پروژه‌ها در دسترس خواهد بود.
              </p>
            )}
          </div>
        ) : null}

        {activeTab === "attachments" ? (
          <div
            role="tabpanel"
            id="task-attachments-panel"
            aria-labelledby="task-attachments-tab"
            className="space-y-3 p-3 sm:p-4"
          >
            {data.collaborationAvailable ? (
              <>
                <div className="rounded-xl border border-dashed bg-muted/10 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-w-0 flex-1 space-y-1 text-[10px] text-muted-foreground">
                      <span>
                        افزودن فایل یا تصویر
                        {" "}
                        <span className="text-[9px]">
                          (حداکثر ۵ مگابایت برای هر فایل)
                        </span>
                      </span>
                      <input
                        ref={fileInput}
                        type="file"
                        multiple
                        accept={PROJECT_TASK_ATTACHMENT_MIME_TYPES.join(",")}
                        disabled={uploading}
                        onChange={(event) => {
                          setSelectedFiles(
                            Array.from(event.currentTarget.files ?? []),
                          );
                          setUploadError(null);
                        }}
                        className="block w-full text-[10px] file:me-2 file:rounded-md file:border-0 file:bg-primary/10 file:px-2 file:py-1.5 file:text-[10px] file:font-medium file:text-primary hover:file:bg-primary/15"
                      />
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      disabled={uploading || selectedFiles.length === 0}
                      onClick={uploadAttachments}
                    >
                      <UploadIcon className="size-3.5" />
                      {uploading ? "در حال بارگذاری…" : "بارگذاری"}
                    </Button>
                  </div>
                  {selectedFiles.length > 0 ? (
                    <p className="mt-2 truncate text-[9px] text-muted-foreground">
                      {selectedFiles.map((file) => file.name).join("، ")}
                    </p>
                  ) : null}
                  {uploadError ? (
                    <p role="alert" className="mt-2 text-[10px] text-destructive">
                      {uploadError}
                    </p>
                  ) : null}
                  <p className="mt-2 text-[9px] text-muted-foreground">
                    {data.attachments.length} از {MAX_PROJECT_TASK_ATTACHMENTS} پیوست
                  </p>
                </div>

                {data.attachments.length === 0 ? (
                  <div className="rounded-xl border border-dashed px-4 py-8 text-center">
                    <PaperclipIcon className="mx-auto size-5 text-muted-foreground" />
                    <p className="mt-2 text-[10px] text-muted-foreground">
                      هنوز فایلی به این کار پیوست نشده است.
                    </p>
                  </div>
                ) : (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {data.attachments.map((attachment) => (
                      <li
                        key={attachment.id}
                        className="flex min-w-0 items-center gap-2 rounded-xl border p-2.5"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          {attachment.mimeType.startsWith("image/") ? (
                            <PaperclipIcon className="size-4" />
                          ) : (
                            <FileTextIcon className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          {attachment.downloadUrl ? (
                            <a
                              href={attachment.downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={attachment.fileName}
                              className="block truncate text-[10px] font-medium hover:text-primary hover:underline"
                            >
                              {attachment.fileName}
                            </a>
                          ) : (
                            <span className="block truncate text-[10px] font-medium">
                              {attachment.fileName}
                            </span>
                          )}
                          <span className="mt-0.5 block truncate text-[9px] text-muted-foreground">
                            {formatFileSize(attachment.sizeBytes)} ·{" "}
                            {attachment.uploadedByName}
                          </span>
                          {!attachment.downloadUrl ? (
                            <span className="block text-[9px] text-amber-700 dark:text-amber-300">
                              لینک دریافت در دسترس نیست
                            </span>
                          ) : null}
                        </span>
                        {attachment.canDelete ? (
                          <AdminForm
                            action={deleteProjectTaskAttachment}
                            hideSubmit
                            className="shrink-0"
                          >
                            <input
                              type="hidden"
                              name="attachment_id"
                              value={attachment.id}
                            />
                            <ConfirmSubmit
                              message={`پیوست «${attachment.fileName}» حذف شود؟`}
                            >
                              <Trash2Icon className="size-3" />
                              <span className="sr-only">حذف پیوست</span>
                            </ConfirmSubmit>
                          </AdminForm>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="py-6 text-center text-[10px] text-muted-foreground">
                پیوست‌ها پس از اعمال مهاجرت همکاری پروژه‌ها در دسترس خواهند بود.
              </p>
            )}
          </div>
        ) : null}

        {activeTab === "activity" ? (
          <div
            role="tabpanel"
            id="task-activity-panel"
            aria-labelledby="task-activity-tab"
            className="p-3 sm:p-4"
          >
            {data.activity.length === 0 ? (
              <div className="rounded-xl border border-dashed px-4 py-8 text-center">
                <ActivityIcon className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-2 text-[10px] text-muted-foreground">
                  {data.activityAvailable
                    ? "تغییری برای نمایش ثبت نشده است."
                    : "تاریخچه پس از اعمال مهاجرت گردش‌کار پروژه‌ها در دسترس خواهد بود."}
                </p>
              </div>
            ) : (
              <ol className="relative space-y-0 before:absolute before:inset-y-2 before:start-[5px] before:w-px before:bg-border">
                {data.activity.map((event) => (
                  <li
                    key={event.id}
                    className="relative flex gap-3 pb-4 last:pb-0"
                  >
                    <span className="z-10 mt-1 size-2.5 shrink-0 rounded-full border-2 border-primary bg-background" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] leading-5">
                        <span className="font-semibold">{event.actorName}</span>{" "}
                        {activityDescription(event)}
                      </p>
                      <time
                        dateTime={event.occurredAt}
                        className="text-[9px] text-muted-foreground"
                      >
                        {dateFormatter.format(new Date(event.occurredAt))}
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
