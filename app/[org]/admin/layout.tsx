import { Suspense } from "react";
import { redirect } from "next/navigation";

import { requireActiveOrganization } from "@/lib/auth/active-org";
import { getMyAccessForOrg, hasAnyAdminAccess } from "@/lib/auth/permissions";
import { AdminSkeleton } from "@/components/skeleton/skeletons";

/**
 * Reading the session/matrix blocks rendering, so the area opts out of
 * instant prerendering instead of streaming a half-authorized shell.
 */
export const instant = false;

export default function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ org: string }>;
}) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminAccessLayout params={params}>{children}</AdminAccessLayout>
    </Suspense>
  );
}

async function AdminAccessLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org: slug } = await params;
  const org = await requireActiveOrganization(slug);

  // Every page and server action re-checks its own capability; this only
  // keeps people with no admin capability out of the area entirely.
  const access = await getMyAccessForOrg(org.id);
  if (!hasAnyAdminAccess(access)) {
    redirect(`/${slug}`);
  }

  return <div className="w-full min-w-0 space-y-6 pt-4">{children}</div>;
}
