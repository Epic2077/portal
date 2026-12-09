"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AtSignIcon,
  Loader2Icon,
  PaperclipIcon,
  SendIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  addProjectTaskComment,
  createProjectTaskAttachmentUploadTarget,
  registerProjectTaskAttachment,
} from "@/lib/projects/collaboration-actions";
import {
  MAX_PROJECT_TASK_ATTACHMENTS,
  MAX_PROJECT_TASK_ATTACHMENT_BYTES,
  PROJECT_TASK_ATTACHMENT_BUCKET,
  PROJECT_TASK_ATTACHMENT_MIME_TYPES,
  type ProjectTaskAttachment,
  type ProjectPersonPreview,
} from "@/lib/projects/types";
import { createClient as createBrowserClient } from "@/lib/supabase/client";

type TaskComposerProps = {
  taskId: string;
  attachments: ProjectTaskAttachment[];
  mentionablePeople: ProjectPersonPreview[];
  collaborationAvailable: boolean;
};

export function TaskComposer({
  taskId,
  attachments,
  mentionablePeople,
  collaborationAvailable,
}: TaskComposerProps) {
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  function stageFiles(files: File[]) {
    if (files.length === 0) return;

    const room = MAX_PROJECT_TASK_ATTACHMENTS - attachments.length;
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
        taskId,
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
        taskId,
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

  if (!collaborationAvailable) {
    return (
      <p className="border-t px-4 py-3 text-center text-[10px] text-muted-foreground">
        گفتگو پس از اعمال مهاجرت همکاری پروژه‌ها در دسترس خواهد بود.
      </p>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={submitUpdate}
      className="space-y-2 border-t bg-muted/20 p-3"
    >
      <input type="hidden" name="task_id" value={taskId} />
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

        {mentionablePeople.length > 0 ? (
          <details className="group">
            <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-1 rounded-lg border px-2.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
              <AtSignIcon className="size-3.5" />
              اطلاع‌رسانی
            </summary>
            <div className="mt-2 max-h-44 w-72 overflow-y-auto rounded-xl border bg-background p-2">
              <p className="px-1 pb-1 text-[9px] text-muted-foreground">
                همکاران انتخاب‌شده اعلان دریافت می‌کنند (حداکثر ۲۰ نفر).
              </p>
              {mentionablePeople.map((person) => (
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
  );
}
