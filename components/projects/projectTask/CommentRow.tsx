import { AtSignIcon } from "lucide-react";

import type { ProjectTaskComment } from "@/lib/projects/types";
import { getInitials } from "@/lib/utils";

import { dateFormatter } from "./formatters";

export function CommentRow({ comment }: { comment: ProjectTaskComment }) {
  return (
    <li className="flex gap-2.5">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-semibold text-primary">
        {getInitials(comment.authorName)}
      </span>
      <div className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2">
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
        <p className="mt-1 whitespace-pre-wrap break-words text-[11px] leading-6">
          {comment.body}
        </p>
        {comment.mentionedPeople.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <AtSignIcon className="size-2.5 text-muted-foreground" />
            {comment.mentionedPeople.map((person) => (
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
