import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ProjectDetailView } from "@/components/projects/project-detail-view";
import { getProjectDetail } from "@/lib/data/projects";
import { requireOrgModule } from "@/lib/org/current";
import { normalizeProjectTaskFilters } from "@/lib/projects/task-filters";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string; id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ProjectDetailSkeleton />}>
      <ProjectDetailRoute params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectDetailRoute({
  params,
  searchParams,
}: {
  params: Promise<{ org: string; id: string }>;
  searchParams: SearchParams;
}) {
  await connection();
  await requireOrgModule("projects");
  const [{ org, id }, rawSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const filters = normalizeProjectTaskFilters(rawSearchParams);
  const detail = await getProjectDetail(id);

  if (!detail) {
    notFound();
  }

  return (
    <ProjectDetailView detail={detail} orgSlug={org} filters={filters} />
  );
}

function ProjectDetailSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-20 animate-pulse rounded-xl bg-muted" />
      <div className="flex gap-2.5 overflow-hidden">
        {[0, 1, 2].map((column) => (
          <div
            key={column}
            className="h-64 flex-1 animate-pulse rounded-2xl bg-muted"
          />
        ))}
      </div>
    </div>
  );
}
