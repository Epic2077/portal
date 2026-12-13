import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ProjectTaskDetailView } from "@/components/projects/project-task-detail-view";
import { getProjectTaskCollaboration } from "@/lib/data/projects";
import { requireOrgModule } from "@/lib/org/current";
import { ProjectTaskSkeleton } from "@/components/skeleton/skeletons";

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
