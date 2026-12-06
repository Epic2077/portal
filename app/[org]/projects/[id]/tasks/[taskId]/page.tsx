import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ProjectTaskDetailView } from "@/components/projects/project-task-detail-view";
import { getProjectTaskCollaboration } from "@/lib/data/projects";
import { requireOrgModule } from "@/lib/org/current";

export default function ProjectTaskPage({
  params,
}: {
  params: Promise<{ org: string; id: string; taskId: string }>;
}) {
  return (
    <Suspense fallback={<ProjectTaskSkeleton />}>
      <ProjectTaskRoute params={params} />
    </Suspense>
  );
}

async function ProjectTaskRoute({
  params,
}: {
  params: Promise<{ org: string; id: string; taskId: string }>;
}) {
  await connection();
  await requireOrgModule("projects");
  const { org, id, taskId } = await params;
  const data = await getProjectTaskCollaboration(id, taskId);

  if (!data) notFound();

  return <ProjectTaskDetailView data={data} orgSlug={org} />;
}

function ProjectTaskSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4" aria-hidden="true">
      <div className="h-4 w-48 animate-pulse rounded bg-muted" />
      <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      <div className="h-80 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
