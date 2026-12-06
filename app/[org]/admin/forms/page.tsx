import { Suspense } from "react";
import { connection } from "next/server";

import { AdminFormsView } from "@/components/admin/forms/admin-forms-view";
import { getAdminForms } from "@/lib/data/forms";
import { requireOrgModule } from "@/lib/org/current";

export default function AdminFormsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormsSkeleton />}>
      <AdminFormsRoute params={params} />
    </Suspense>
  );
}

async function AdminFormsRoute({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  await connection();
  await requireOrgModule("forms");
  const { org } = await params;
  const data = await getAdminForms();

  return <AdminFormsView data={data} orgSlug={org} />;
}

function AdminFormsSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
