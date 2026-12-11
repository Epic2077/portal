import { OrgBoardPost } from "@/lib/data/org-board";
import { formatPostDate } from "@/lib/format";
import TagBadge from "./tagbadge";
import { PostActions } from "./org-board-view";

import { cn } from "cn";
import { PinIcon } from "lucide-react";

export default function PostCard({
  post,
  canPost,
  canManage,
}: {
  post: OrgBoardPost;
  canPost: boolean;
  canManage: boolean;
}) {
  return (
    <article
      className={cn(
        "rounded-xl border bg-card p-4",
        post.isPinned &&
          "border-amber-300/70 bg-amber-50/40 dark:bg-amber-950/20",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold leading-6">
            {post.isPinned ? (
              <PinIcon className="me-1 inline size-3.5 text-amber-600" />
            ) : null}
            {post.title}
          </h3>
          {post.tag ? <TagBadge tag={post.tag} /> : null}
        </div>
        <PostActions post={post} canPost={canPost} canManage={canManage} />
      </div>
      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-foreground/90">
        {post.body}
      </p>
      <p className="mt-3 text-[11px] text-muted-foreground">
        {post.authorName}
        {post.isMine ? " (شما)" : ""} · {formatPostDate(post.createdAt)}
      </p>
    </article>
  );
}
