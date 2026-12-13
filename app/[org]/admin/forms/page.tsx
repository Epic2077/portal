import { Suspense } from "react";
import { connection } from "next/server";

import { AdminFormsView } from "@/components/admin/forms/admin-forms-view";
import { getAdminForms } from "@/lib/data/forms";
import { requireOrgModule } from "@/lib/org/current";
import { AdminFormsSkeleton } from "@/components/skeleton/skeletons";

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
