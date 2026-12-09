import {
  DownloadIcon,
  FileTextIcon,
  PaperclipIcon,
  Trash2Icon,
} from "lucide-react";

import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { deleteProjectTaskAttachment } from "@/lib/projects/collaboration-actions";
import type { ProjectTaskAttachment } from "@/lib/projects/types";

import { dateFormatter, formatFileSize } from "./formatters";

export function AttachmentRow({
  attachment,
}: {
  attachment: ProjectTaskAttachment;
}) {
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
              <input type="hidden" name="attachment_id" value={attachment.id} />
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
