"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIcon,
  ArrowRightLeftIcon,
  ArrowUpRightIcon,
  AtSignIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  DownloadIcon,
  FileTextIcon,
  FlagIcon,
  Loader2Icon,
  MessageSquareTextIcon,
  PaperclipIcon,
  SendIcon,
  TimerIcon,
  Trash2Icon,
  UsersIcon,
  XIcon,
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
  type ProjectTaskAttachment,
  type ProjectTaskCollaborationData,
} from "@/lib/projects/types";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { cn, getInitials } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

const EVENT_LABELS: Record<string, string> = {
  task_created: "کار را ایجاد کرد",
  task_backfilled: "کار را به سامانه افزود",
  task_deleted: "کار را حذف کرد",
  task_updated: "جزئیات کار را ویرایش کرد",
  priority_changed: "اولویت کار را تغییر داد",
  assignee_changed: "مسئول کار را تغییر داد",
  assignee_added: "همکار را به کار افزود",
  assignee_removed: "همکار را از کار برداشت",
  deadline_changed: "مهلت کار را تغییر داد",
  timer_started: "زمان‌سنج کار را شروع کرد",
  timer_stopped: "زمان‌سنج کار را متوقف کرد",
  attachment_removed: "یک پیوست را حذف کرد",
  comment_added: "نظر ثبت کرد",
};

const EVENT_ICONS: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  task_created: ActivityIcon,
  task_backfilled: ActivityIcon,
  task_moved: ArrowRightLeftIcon,
  priority_changed: FlagIcon,
  assignee_changed: UsersIcon,
  assignee_added: UsersIcon,
  assignee_removed: UsersIcon,
  deadline_changed: CalendarClockIcon,
  timer_started: TimerIcon,
  timer_stopped: TimerIcon,
};

/** Comments and attachments are rendered as their own cards, so the matching
 * activity rows would only repeat them. */
const REDUNDANT_EVENTS = new Set(["comment_added", "attachment_added"]);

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

type FeedItem =
  | { kind: "comment"; id: string; at: string; index: number }
  | { kind: "attachment"; id: string; at: string; index: number }
  | { kind: "event"; id: string; at: string; index: number };

/**
 * Jira-style task view: one conversation stream that mixes comments,
 * attachments and the activity report, with the details collapsed into a
 * sidebar and the composer pinned under the conversation.
 */
export function ProjectTaskDetailView({
  data,
  orgSlug,
  presentation = "page",
}: {
  data: ProjectTaskCollaborationData;
  orgSlug: string;
  presentation?: "page" | "dialog";
}) {
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const feedContainer = useRef<HTMLDivElement>(null);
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

  const feed = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [];

    data.comments.forEach((comment, index) => {
      items.push({
        kind: "comment",
        id: `comment-${comment.id}`,
        at: comment.createdAt,
        index,
      });
    });

    data.attachments.forEach((attachment, index) => {
      items.push({
        kind: "attachment",
        id: `attachment-${attachment.id}`,
        at: attachment.createdAt,
        index,
      });
    });

    data.activity.forEach((event, index) => {
      if (REDUNDANT_EVENTS.has(event.eventType)) {
        return;
      }
      items.push({
        kind: "event",
        id: `event-${event.id}`,
        at: event.occurredAt,
        index,
      });
    });

    return items.sort(
      (left, right) =>
        new Date(left.at).getTime() - new Date(right.at).getTime(),
    );
  }, [data.activity, data.attachments, data.comments]);

  // Chat-like: the newest entry is the one you want to see when the task opens.
  useEffect(() => {
    const node = feedContainer.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [data.task.id, feed.length]);

  function stageFiles(files: File[]) {
    if (files.length === 0) return;

    const room = MAX_PROJECT_TASK_ATTACHMENTS - data.attachments.length;
    const supportedTypes = new Set<string>(PROJECT_TASK_ATTACHMENT_MIME_TYPES);
    const accepted: File[] = [];
    let message: string | null = null;

    for (const file of files) {
      if (stagedFiles.length + accepted.length >= room) {
        message = `برای هر کار حداکثر ${MAX_PROJECT_TASK_ATTACHMENTS} پیوست می‌توانید ثبت کنید.`;
        break;
      }
      if (
        !supportedTypes.has(file.type) ||
        file.size <= 0 ||
        file.size > MAX_PROJECT_TASK_ATTACHMENT_BYTES
      ) {
        message = `نوع یا حجم فایل «${file.name}» پشتیبانی نمی‌شود. سقف هر فایل ۵ مگابایت است.`;
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length > 0) {
      setStagedFiles((current) => [...current, ...accepted]);
    }
    setError(message);
  }

  async function uploadStagedFiles(): Promise<number> {
    if (stagedFiles.length === 0) return 0;

    const supabase = createBrowserClient();
    let uploaded = 0;

    for (const file of stagedFiles) {
      const target = await createProjectTaskAttachmentUploadTarget({
        taskId: data.task.id,
        name: file.name,
        mime: file.type,
        size: file.size,
      });
      if ("error" in target) {
        throw new Error(target.error);
      }

      const { error: uploadError } = await supabase.storage
        .from(PROJECT_TASK_ATTACHMENT_BUCKET)
        .uploadToSignedUrl(target.path, target.token, file, {
          contentType: file.type,
        });
      if (uploadError) {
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
      uploaded += 1;
    }

    return uploaded;
  }

  async function submitUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const body = String(formData.get("body") ?? "").trim();

    if (!body && stagedFiles.length === 0) {
      setError("متن پیام را بنویسید یا یک فایل پیوست کنید.");
      return;
    }

    setPending(true);
    setError(null);

    try {
      if (body) {
        const result = await addProjectTaskComment(undefined, formData);
        if (result?.error) {
          setError(result.error);
          return;
        }
      }

      let uploaded = 0;
      try {
        uploaded = await uploadStagedFiles();
      } catch (uploadFailure) {
        const message =
          uploadFailure instanceof Error
            ? uploadFailure.message
            : "بارگذاری پیوست ممکن نشد.";
        setError(uploaded > 0 ? `${message} ${uploaded} فایل ثبت شد.` : message);
        if (uploaded > 0) {
          setStagedFiles((current) => current.slice(uploaded));
          router.refresh();
        }
        return;
      }

      form.reset();
      setStagedFiles([]);
      if (fileInput.current) fileInput.current.value = "";
      toast.success(
        body && uploaded > 0
          ? "پیام و پیوست‌ها ثبت شدند."
          : uploaded > 0
            ? "پیوست‌ها ثبت شدند."
            : "پیام شما ثبت شد.",
      );
      router.refresh();
    } catch (failure) {
      console.error("submitUpdate failed", failure);
      setError("ثبت پیام ممکن نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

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
        {/* conversation ------------------------------------------------------ */}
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
              <code>20261203190000_project_collaboration.sql</code> فعال می‌شوند.
            </p>
          ) : null}
          {!data.activityAvailable ? (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-[10px] leading-5 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
              تاریخچه تغییرات پس از اعمال مهاجرت{" "}
              <code>20261203170000_project_workflow_analytics.sql</code> فعال
              می‌شود.
            </p>
          ) : null}

          <section
            className={cn(
              "flex max-h-[70vh] flex-col overflow-hidden rounded-2xl border bg-card",
              isDialog && "min-h-0 max-h-none flex-1",
            )}
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
              <h2 className="flex items-center gap-1.5 text-xs font-semibold">
                <MessageSquareTextIcon className="size-3.5 text-primary" />
                گفتگو و رویدادها
              </h2>
              <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
                <span className="rounded-full bg-muted px-1.5 py-0.5 tabular-nums">
                  {data.comments.length} پیام
                </span>
                <span className="rounded-full bg-muted px-1.5 py-0.5 tabular-nums">
                  {data.attachments.length} پیوست
                </span>
              </div>
            </header>

            <div ref={feedContainer} className="min-h-0 flex-1 overflow-y-auto">
              {feed.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <MessageSquareTextIcon className="mx-auto size-5 text-muted-foreground" />
                  <p className="mt-2 text-[10px] text-muted-foreground">
                    هنوز پیامی ثبت نشده است. گفتگو را از پایین همین صفحه شروع
                    کنید.
                  </p>
                </div>
              ) : (
                <ol className="space-y-3 p-3 sm:p-4">
                  {feed.map((item) => {
                    if (item.kind === "comment") {
                      const comment = data.comments[item.index];
                      return (
                        <CommentRow
                          key={item.id}
                          name={comment.authorName}
                          at={comment.createdAt}
                          body={comment.body}
                          mentions={comment.mentionedPeople}
                        />
                      );
                    }
                    if (item.kind === "attachment") {
                      return (
                        <AttachmentRow
                          key={item.id}
                          attachment={data.attachments[item.index]}
                        />
                      );
                    }
                    const event = data.activity[item.index];
                    return <EventRow key={item.id} event={event} />;
                  })}
                </ol>
              )}
            </div>

            {data.collaborationAvailable ? (
              <form
                ref={formRef}
                onSubmit={submitUpdate}
                className="space-y-2 border-t bg-muted/20 p-3"
              >
                <input type="hidden" name="task_id" value={data.task.id} />
                <textarea
                  name="body"
                  rows={3}
                  maxLength={4000}
                  placeholder="پیام، گزارش پیشرفت یا یادداشت خود را بنویسید…"
                  className="w-full resize-y rounded-xl border border-input bg-background px-3 py-2 text-[11px] leading-6 outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  onKeyDown={(event) => {
                    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                      formRef.current?.requestSubmit();
                    }
                  }}
                />

                {stagedFiles.length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {stagedFiles.map((file, index) => (
                      <li
                        key={`${file.name}-${index}`}
                        className="flex max-w-56 items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[9px]"
                      >
                        <PaperclipIcon className="size-2.5 shrink-0" />
                        <span className="truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setStagedFiles((current) =>
                              current.filter((_, position) => position !== index),
                            )
                          }
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`حذف ${file.name}`}
                        >
                          <XIcon className="size-2.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInput}
                    type="file"
                    multiple
                    accept={PROJECT_TASK_ATTACHMENT_MIME_TYPES.join(",")}
                    className="hidden"
                    disabled={pending}
                    onChange={(event) => {
                      stageFiles(Array.from(event.currentTarget.files ?? []));
                      event.currentTarget.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    disabled={pending}
                    onClick={() => fileInput.current?.click()}
                  >
                    <PaperclipIcon className="size-3.5" />
                    پیوست
                  </Button>

                  {data.mentionablePeople.length > 0 ? (
                    <details className="group">
                      <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-1 rounded-lg border px-2.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
                        <AtSignIcon className="size-3.5" />
                        اطلاع‌رسانی
                      </summary>
                      <div className="mt-2 max-h-44 w-72 overflow-y-auto rounded-xl border bg-background p-2">
                        <p className="px-1 pb-1 text-[9px] text-muted-foreground">
                          همکاران انتخاب‌شده اعلان دریافت می‌کنند (حداکثر ۲۰ نفر).
                        </p>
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

                  <span className="ms-auto hidden text-[9px] text-muted-foreground sm:block">
                    Ctrl + Enter برای ارسال
                  </span>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={pending}
                    className="gap-1"
                  >
                    {pending ? (
                      <Loader2Icon className="size-3.5 animate-spin" />
                    ) : (
                      <SendIcon className="size-3.5" />
                    )}
                    ارسال
                  </Button>
                </div>

                {error ? (
                  <p role="alert" className="text-[10px] text-destructive">
                    {error}
                  </p>
                ) : null}
              </form>
            ) : (
              <p className="border-t px-4 py-3 text-center text-[10px] text-muted-foreground">
                گفتگو پس از اعمال مهاجرت همکاری پروژه‌ها در دسترس خواهد بود.
              </p>
            )}
          </section>
        </div>

        {/* details ---------------------------------------------------------- */}
        <aside
          className={cn(
            "space-y-3",
            isDialog &&
              "order-2 max-h-36 overflow-y-auto space-y-2 lg:order-1 lg:max-h-none",
          )}
        >
          <section className="rounded-2xl border bg-card p-3.5">
            <h2 className="text-[11px] font-semibold">جزئیات کار</h2>
            <dl className="mt-2 space-y-2 text-[10px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">وضعیت</dt>
                <dd>
                  <TaskStatusBadge status={data.task.status} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">اولویت</dt>
                <dd>
                  <PriorityBadge priority={data.task.priority} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">ستون</dt>
                <dd className="truncate font-medium">{data.task.columnName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1 text-muted-foreground">
                  <CalendarDaysIcon className="size-3" />
                  مهلت
                </dt>
                <dd>
                  {data.task.dueDate ? (
                    <TaskDeadlineBadge
                      dueDate={data.task.dueDate}
                      dueTime={data.task.dueTime}
                      todayIso={data.todayIso}
                    />
                  ) : (
                    <span className="text-muted-foreground">ندارد</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">ثبت‌کننده</dt>
                <dd className="truncate font-medium">{data.task.createdByName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">ایجاد</dt>
                <dd className="text-muted-foreground">
                  {dateFormatter.format(new Date(data.task.createdAt))}
                </dd>
              </div>
            </dl>

            <Link
              href={taskUrl}
              className="mt-3 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[10px] transition-colors hover:bg-muted"
            >
              <span className="truncate">{data.project.name}</span>
              <ArrowUpRightIcon className="size-3 shrink-0 text-muted-foreground" />
            </Link>
          </section>

          <section className="rounded-2xl border bg-card p-3.5 text-[10px] text-muted-foreground">
            <h2 className="text-[11px] font-semibold text-foreground">
              راهنمای گفتگو
            </h2>
            <ul className="mt-2 space-y-1.5 leading-5">
              <li>· پیام‌ها، پیوست‌ها و تغییرات کار در یک جریان دیده می‌شوند.</li>
              <li>· با «پیوست» فایل را همراه همان پیام می‌فرستید.</li>
              <li>· با «اطلاع‌رسانی» همکاران را مطلع کنید.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function CommentRow({
  name,
  at,
  body,
  mentions,
}: {
  name: string;
  at: string;
  body: string;
  mentions: { id: string; fullName: string }[];
}) {
  return (
    <li className="flex gap-2.5">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-semibold text-primary">
        {getInitials(name)}
      </span>
      <div className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2">
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[10px] font-semibold">{name}</span>
          <time dateTime={at} className="text-[9px] text-muted-foreground">
            {dateFormatter.format(new Date(at))}
          </time>
        </header>
        <p className="mt-1 whitespace-pre-wrap break-words text-[11px] leading-6">
          {body}
        </p>
        {mentions.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <AtSignIcon className="size-2.5 text-muted-foreground" />
            {mentions.map((person) => (
              <span
                key={person.id}
                className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] text-primary"
              >
                {person.fullName}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </li>
  );
}

function AttachmentRow({ attachment }: { attachment: ProjectTaskAttachment }) {
  const isImage = attachment.mimeType.startsWith("image/");

  return (
    <li className="flex gap-2.5">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {isImage ? (
          <PaperclipIcon className="size-3.5" />
        ) : (
          <FileTextIcon className="size-3.5" />
        )}
      </span>
      <div className="min-w-0 flex-1 overflow-hidden rounded-xl border bg-background">
        {isImage && attachment.downloadUrl ? (
          <a
            href={attachment.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block bg-muted/30"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={attachment.downloadUrl}
              alt={attachment.fileName}
              className="max-h-40 w-auto max-w-full object-contain"
            />
          </a>
        ) : null}
        <div className="flex min-w-0 items-center gap-2 px-3 py-2">
          <span className="min-w-0 flex-1">
            {attachment.downloadUrl ? (
              <a
                href={attachment.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={attachment.fileName}
                className="flex items-center gap-1 truncate text-[10px] font-medium hover:text-primary hover:underline"
              >
                <DownloadIcon className="size-2.5 shrink-0" />
                <span className="truncate">{attachment.fileName}</span>
              </a>
            ) : (
              <span className="block truncate text-[10px] font-medium">
                {attachment.fileName}
              </span>
            )}
            <span className="mt-0.5 block truncate text-[9px] text-muted-foreground">
              {formatFileSize(attachment.sizeBytes)} ·{" "}
              {attachment.uploadedByName} ·{" "}
              {dateFormatter.format(new Date(attachment.createdAt))}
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
        </div>
      </div>
    </li>
  );
}

function EventRow({ event }: { event: ProjectTaskActivityItem }) {
  const Icon = EVENT_ICONS[event.eventType] ?? ActivityIcon;

  return (
    <li className="flex items-start gap-2 ps-1 text-[10px] leading-5 text-muted-foreground">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted/60">
        <Icon className="size-2.5" />
      </span>
      <p className="min-w-0 flex-1">
        <span className="font-medium text-foreground">{event.actorName}</span>{" "}
        {activityDescription(event)}
        {" · "}
        <time dateTime={event.occurredAt} className="text-[9px]">
          {dateFormatter.format(new Date(event.occurredAt))}
        </time>
      </p>
    </li>
  );
}
