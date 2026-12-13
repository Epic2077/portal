import { Suspense } from "react";
import { connection } from "next/server";

import { NewForm } from "@/components/forms/new-form";
import { getFormComposer } from "@/lib/data/forms";
import { requireOrgModule } from "@/lib/org/current";
import { ComposerSkeleton } from "@/components/skeleton/skeletons";

export default function NewFormPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  return (
    <Suspense fallback={<ComposerSkeleton />}>
      <ComposerRoute params={params} />
    </Suspense>
  );
}

async function ComposerRoute({ params }: { params: Promise<{ org: string }> }) {
  // Today's date drives the Shamsi pickers' defaults.
  await connection();
  await requireOrgModule("forms");
  const { org } = await params;
  const composer = await getFormComposer();

  return <NewForm composer={composer} orgSlug={org} />;
}
