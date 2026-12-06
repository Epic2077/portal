import { Suspense } from "react";
import { connection } from "next/server";

import { FormsOverviewView } from "@/components/forms/forms-overview-view";
import { getFormsOverview } from "@/lib/data/forms";
import { requireOrgModule } from "@/lib/org/current";

export default function FormsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  return (
    <Suspense fallback={<FormsSkeleton />}>
      <FormsRoute params={params} />
    </Suspense>
  );
}

async function FormsRoute({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  // The loader resolves the viewer's access and the relative queues per request.
  await connection();
  await requireOrgModule("forms");
  const { org } = await params;
  const data = await getFormsOverview();

  return <FormsOverviewView data={data} orgSlug={org} />;
}

function FormsSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-28 animate-pulse rounded-2xl bg-muted" />
        <div className="h-28 animate-pulse rounded-2xl bg-muted" />
        <div className="h-28 animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      <div className="h-40 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
