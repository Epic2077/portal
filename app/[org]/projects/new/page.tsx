import { Suspense } from "react";
import { connection } from "next/server";

import { ProjectForm } from "@/components/projects/project-form";
import { getMyAccess } from "@/lib/auth/permissions";
import { getProjectFormOptions } from "@/lib/data/projects";
import { requireOrgModule } from "@/lib/org/current";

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
    <ProjectForm
      options={options}
      viewerId={access.userId}
      orgSlug={org}
    />
  );
}

function ProjectFormSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-hidden="true">
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
