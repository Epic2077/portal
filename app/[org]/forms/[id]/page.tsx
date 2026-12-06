import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { FormDetailView } from "@/components/forms/form-detail-view";
import { getCurrentProfile } from "@/lib/auth/session";
import { getFormSubmission } from "@/lib/data/forms";
import { requireOrgModule } from "@/lib/org/current";

export default function FormDetailPage({
  params,
}: {
  params: Promise<{ org: string; id: string }>;
}) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <FormDetailRoute params={params} />
    </Suspense>
  );
}

async function FormDetailRoute({
  params,
}: {
  params: Promise<{ org: string; id: string }>;
}) {
  await connection();
  await requireOrgModule("forms");
  const { org, id } = await params;

  // RLS returns null for forms this viewer may not see; render a 404 instead
  // of leaking the existence of another employee's request.
  const [detail, profile] = await Promise.all([
    getFormSubmission(id),
    getCurrentProfile(),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <FormDetailView
      detail={detail}
      orgSlug={org}
      viewerName={profile.full_name}
    />
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-20 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-2xl bg-muted" />
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    </div>
  );
}
