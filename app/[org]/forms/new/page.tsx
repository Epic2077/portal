import { Suspense } from "react";
import { connection } from "next/server";

import { NewForm } from "@/components/forms/new-form";
import { getFormComposer } from "@/lib/data/forms";
import { requireOrgModule } from "@/lib/org/current";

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

async function ComposerRoute({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  // Today's date drives the Shamsi pickers' defaults.
  await connection();
  await requireOrgModule("forms");
  const { org } = await params;
  const composer = await getFormComposer();

  return <NewForm composer={composer} orgSlug={org} />;
}

function ComposerSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-hidden="true">
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
        <div className="h-36 animate-pulse rounded-2xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
