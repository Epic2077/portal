"use client";

import { useRouter } from "next/navigation";

import { ProjectTaskDetailView } from "@/components/projects/project-task-detail-view";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import type { ProjectTaskCollaborationData } from "@/lib/projects/types";

export function ProjectTaskDialog({
  data,
  orgSlug,
}: {
  data: ProjectTaskCollaborationData;
  orgSlug: string;
}) {
  const router = useRouter();

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
    >
      <SheetContent
        side="center"
        className="h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-none gap-0 overflow-hidden rounded-2xl border bg-background p-0 shadow-2xl sm:h-[min(92dvh,58rem)] sm:w-[min(96vw,86rem)]"
      >
        <SheetTitle className="sr-only">{data.task.title}</SheetTitle>
        <ProjectTaskDetailView
          data={data}
          orgSlug={orgSlug}
          presentation="dialog"
        />
      </SheetContent>
    </Sheet>
  );
}
