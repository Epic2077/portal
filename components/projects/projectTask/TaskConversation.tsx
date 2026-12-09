"use client";

import { useEffect, useMemo, useRef } from "react";
import { MessageSquareTextIcon } from "lucide-react";

import type { ProjectTaskCollaborationData } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

import { AttachmentRow } from "./AttachmentRow";
import { CommentRow } from "./CommentRow";
import { EventRow } from "./EventRow";
import { TaskComposer } from "./TaskComposer";

type FeedItem =
  | { kind: "comment"; id: string; at: string; index: number }
  | { kind: "attachment"; id: string; at: string; index: number }
  | { kind: "event"; id: string; at: string; index: number };

const REDUNDANT_EVENTS = new Set(["comment_added", "attachment_added"]);

export function TaskConversation({
  data,
  isDialog,
}: {
  data: ProjectTaskCollaborationData;
  isDialog: boolean;
}) {
  const feedContainer = useRef<HTMLDivElement>(null);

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
      if (REDUNDANT_EVENTS.has(event.eventType)) return;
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

  useEffect(() => {
    const node = feedContainer.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [data.task.id, feed.length]);

  return (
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

      <div
        ref={feedContainer}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {feed.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <MessageSquareTextIcon className="mx-auto size-5 text-muted-foreground" />
            <p className="mt-2 text-[10px] text-muted-foreground">
              هنوز پیامی ثبت نشده است. گفتگو را از پایین همین صفحه شروع کنید.
            </p>
          </div>
        ) : (
          <ol className="space-y-3 p-3 sm:p-4">
            {feed.map((item) => {
              if (item.kind === "comment") {
                return (
                  <CommentRow
                    key={item.id}
                    comment={data.comments[item.index]}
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
              return (
                <EventRow
                  key={item.id}
                  event={data.activity[item.index]}
                />
              );
            })}
          </ol>
        )}
      </div>

      <TaskComposer
        taskId={data.task.id}
        attachments={data.attachments}
        mentionablePeople={data.mentionablePeople}
        collaborationAvailable={data.collaborationAvailable}
      />
    </section>
  );
}
