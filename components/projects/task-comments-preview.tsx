"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDownIcon, MessageSquareTextIcon } from "lucide-react";
import { toast } from "sonner";

import { markProjectTaskActivityRead } from "@/lib/projects/collaboration-actions";
import type { ProjectTaskCommentPreview } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

export function TaskCommentsPreview({
  taskId,
  commentCount,
  recentComments,
  hasUnreadActivity,
}: {
  taskId: string;
  commentCount: number;
  recentComments: ProjectTaskCommentPreview[];
  hasUnreadActivity: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [unread, setUnread] = useState(hasUnreadActivity);
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function toggleExpanded() {
    const shouldExpand = !expanded;
    setExpanded(shouldExpand);
    if (!shouldExpand || !unread || pending) return;

    setPending(true);
    try {
      const result = await markProjectTaskActivityRead(taskId);
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      setUnread(false);
      router.refresh();
    } catch (error) {
      console.error("TaskCommentsPreview mark-read failed", error);
      toast.error("خوانده‌شدن فعالیت کار ثبت نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={toggleExpanded}
        aria-expanded={expanded}
        disabled={pending}
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[9px] transition-colors hover:bg-muted disabled:opacity-50",
          unread
            ? "text-amber-700 dark:text-amber-300"
            : "text-muted-foreground",
        )}
      >
        <MessageSquareTextIcon className="size-2.5" />
        {commentCount.toLocaleString("fa-IR")} نظر
        {unread ? (
          <span className="rounded-full bg-amber-100 px-1 text-[8px] font-medium dark:bg-amber-400/15">
            جدید
          </span>
        ) : null}
        <ChevronDownIcon
          className={cn(
            "size-2.5 transition-transform",
            expanded && "rotate-180",
          )}
        />
      </button>

      {expanded ? (
        <div className="mt-1.5 space-y-1 rounded-lg bg-muted/40 p-2">
          {recentComments.length > 0 ? (
            recentComments.map((comment) => (
              <div
                key={comment.id}
                className="border-b border-border/60 pb-1 last:border-0 last:pb-0"
              >
                <p className="text-[9px] font-medium text-foreground">
                  {comment.authorName}
                </p>
                <p className="whitespace-pre-wrap break-words text-[9px] leading-4 text-muted-foreground">
                  {comment.body}
                </p>
              </div>
            ))
          ) : (
            <p className="text-[9px] text-muted-foreground">
              برای دیدن گفتگو، جزئیات کار را باز کنید.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
