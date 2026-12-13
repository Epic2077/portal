import { Suspense } from "react";
import { connection } from "next/server";

import { ProjectForm } from "@/components/projects/project-form";
import { getMyAccess } from "@/lib/auth/permissions";
import { getProjectFormOptions } from "@/lib/data/projects";
import { requireOrgModule } from "@/lib/org/current";
import { ProjectFormSkeleton } from "@/components/skeleton/skeletons";

export default function NewProjectPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  return (
    <Suspense fallback={<ProjectFormSkeleton />}>
      <NewProjectRoute params={params} />
    </Suspense>
  );
}

async function NewProjectRoute({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  await connection();
  await requireOrgModule("projects");
  const { org } = await params;
  const [options, access] = await Promise.all([
    getProjectFormOptions(),
    getMyAccess(),
  ]);

  return (
    <ProjectForm options={options} viewerId={access.userId} orgSlug={org} />
  );
}
