import { Suspense } from "react";
import { connection } from "next/server";

import { JobsAnalyticsView } from "@/components/projects/jobs-analytics-view";
import { getProjectActivityAnalytics } from "@/lib/data/projects";
import { normalizeProjectActivityFilters } from "@/lib/projects/analytics";
import { requireOrgModule } from "@/lib/org/current";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * First-class analytics tab: the same scoped report the «کارهای من» page used
 * to host behind `?view=analytics`, so it gets its own sidebar entry and URL.
 */
export default function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<AnalyticsSkeleton />}>
      <AnalyticsRoute params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function AnalyticsRoute({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: SearchParams;
}) {
  await connection();
  await requireOrgModule("projects");
  const [{ org }, raw] = await Promise.all([params, searchParams]);
  const data = await getProjectActivityAnalytics(
    normalizeProjectActivityFilters({
      period: raw.period,
      date: raw.date,
      scope: raw.scope,
      member: raw.member,
    }),
  );

  return <JobsAnalyticsView data={data} orgSlug={org} />;
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="h-14 animate-pulse rounded-2xl bg-muted" />
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
