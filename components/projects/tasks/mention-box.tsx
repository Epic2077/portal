import { AdminForm } from "@/components/admin/admin-form";
import { markProjectTaskMentionsRead } from "@/lib/projects/collaboration-actions";
import { MyTasksData } from "@/lib/projects/types";
import { AtSignIcon } from "lucide-react";
import Link from "next/link";
import { dateFormatter } from "../projectTask/formatters";

export default function MentionInbox({
  data,
  orgSlug,
}: {
  data: MyTasksData;
  orgSlug: string;
}) {
  if (!data.mentionNotificationsAvailable) {
    return (
      <p className="rounded-xl border border-dashed bg-muted/20 px-3 py-2 text-[10px] text-muted-foreground">
        صندوق منشن پس از اعمال مهاجرت{" "}
        <code>20261203190000_project_collaboration.sql</code> فعال می‌شود.
      </p>
    );
  }
  if (data.mentionNotifications.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-2xl border border-primary/20 bg-primary/[0.03]">
      <header className="flex flex-wrap items-center gap-2 border-b border-primary/10 px-3 py-2.5">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <AtSignIcon className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xs font-semibold">منشن‌های خوانده‌نشده</h2>
          <p className="text-[9px] text-muted-foreground">
            {data.mentionNotifications.length} اعلان اخیر
          </p>
        </div>
        <AdminForm
          action={markProjectTaskMentionsRead}
          submitLabel="علامت‌گذاری به‌عنوان خوانده‌شده"
          variant="outline"
          size="sm"
          className="shrink-0"
        >
          {null}
        </AdminForm>
      </header>

      <ul className="divide-y divide-border/70">
        {data.mentionNotifications.map((mention) => (
          <li key={mention.id}>
            <Link
              href={`/${orgSlug}/projects/${mention.projectId}/tasks/${mention.taskId}`}
              className="block px-3 py-2.5 transition-colors hover:bg-muted/50"
            >
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9px] text-muted-foreground">
                <span className="font-medium text-foreground">
                  {mention.authorName}
                </span>
                <span>در {mention.projectName}</span>
                <span className="ms-auto">
                  {dateFormatter.format(new Date(mention.createdAt))}
                </span>
              </span>
              <span className="mt-1 block text-[10px] font-medium">
                {mention.taskTitle}
              </span>
              <span className="mt-0.5 block line-clamp-2 text-[10px] leading-5 text-muted-foreground">
                {mention.commentBody}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
