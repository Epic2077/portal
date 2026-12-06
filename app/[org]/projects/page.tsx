import { Suspense } from "react";
import { connection } from "next/server";

import { ProjectsDashboardView } from "@/components/projects/projects-dashboard-view";
import { getProjectsDashboard } from "@/lib/data/projects";
import type { ProjectsFilters } from "@/lib/projects/types";
import { requireOrgModule } from "@/lib/org/current";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseFilters(params: Record<string, string | string[] | undefined>): ProjectsFilters {
  const scope = one(params.scope);
  const status = one(params.status);

  return {
    q: one(params.q).trim().slice(0, 120),
    scope:
      scope === "member" || scope === "owner" ? scope : "visible",
    status:
      status === "archived" || status === "all" ? status : "active",
  };
}

export default function ProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ProjectsSkeleton />}>
      <ProjectsRoute params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectsRoute({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: SearchParams;
}) {
  await connection();
  await requireOrgModule("projects");
  const [{ org }, raw] = await Promise.all([params, searchParams]);
  const data = await getProjectsDashboard(parseFilters(raw));

  return <ProjectsDashboardView data={data} orgSlug={org} />;
}

function ProjectsSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      </div>
    </div>
  );
}
