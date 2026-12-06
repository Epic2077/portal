import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ProjectTaskDialog } from "@/components/projects/project-task-dialog";
import { getProjectTaskCollaboration } from "@/lib/data/projects";
import { requireOrgModule } from "@/lib/org/current";

export default async function ProjectTaskModalPage({
  params,
}: {
  params: Promise<{ org: string; id: string; taskId: string }>;
}) {
  await connection();
  await requireOrgModule("projects");
  const { org, id, taskId } = await params;
  const data = await getProjectTaskCollaboration(id, taskId);

  if (!data) notFound();

  return <ProjectTaskDialog data={data} orgSlug={org} />;
}
