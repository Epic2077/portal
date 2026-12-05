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
        side="right"
        className="w-full max-w-full gap-0 overflow-y-auto p-0 sm:w-[min(92vw,64rem)] sm:max-w-none"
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
