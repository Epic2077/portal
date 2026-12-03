import { DownloadIcon, FileTextIcon, ImageIcon } from "lucide-react";

import type { FormAttachmentItem } from "@/lib/forms/types";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
}

export function FormAttachments({
  files,
  compact = false,
}: {
  files: FormAttachmentItem[];
  compact?: boolean;
}) {
  if (files.length === 0) {
    return (
      <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-4 text-center text-[11px] text-muted-foreground">
        پیوستی ثبت نشده است.
      </p>
    );
  }

  const images = files.filter((file) => file.mimeType.startsWith("image/"));
  const others = files.filter((file) => !file.mimeType.startsWith("image/"));

  return (
    <div className="space-y-3">
      {images.length > 0 ? (
        <div className={compact ? "grid grid-cols-3 gap-2" : "grid gap-3 sm:grid-cols-2"}>
          {images.map((file) => (
            <a
              key={file.id}
              href={file.url ?? undefined}
              target="_blank"
              rel="noreferrer"
              className="group overflow-hidden rounded-xl border bg-muted/20"
            >
              <span className="block aspect-[4/3] overflow-hidden bg-muted">
                {file.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={file.url}
                    alt={file.fileName}
                    className="size-full object-cover transition-transform group-hover:scale-[1.02]"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center">
                    <ImageIcon className="size-5 text-muted-foreground" />
                  </span>
                )}
              </span>
              <span className="block truncate px-2 py-1.5 text-[10px] text-muted-foreground">
                {file.fileName} · {formatBytes(file.sizeBytes)}
              </span>
            </a>
          ))}
        </div>
      ) : null}

      {others.length > 0 ? (
        <ul className="space-y-2">
          {others.map((file) => (
            <li
              key={file.id}
              className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2"
            >
              <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium">
                  {file.fileName}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {formatBytes(file.sizeBytes)}
                </span>
              </span>
              {file.url ? (
                <a
                  href={file.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={`دانلود ${file.fileName}`}
                >
                  <DownloadIcon className="size-3.5" />
                </a>
              ) : (
                <span className="text-[10px] text-muted-foreground">
                  در دسترس نیست
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
