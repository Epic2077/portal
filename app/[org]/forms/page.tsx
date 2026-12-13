import { Suspense } from "react";
import { connection } from "next/server";

import { FormsOverviewView } from "@/components/forms/forms-overview-view";
import { getFormsOverview } from "@/lib/data/forms";
import { requireOrgModule } from "@/lib/org/current";
import { FormsSkeleton } from "@/components/skeleton/skeletons";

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

async function FormsRoute({ params }: { params: Promise<{ org: string }> }) {
  // The loader resolves the viewer's access and the relative queues per request.
  await connection();
  await requireOrgModule("forms");
  const { org } = await params;
  const data = await getFormsOverview();

  return <FormsOverviewView data={data} orgSlug={org} />;
}
