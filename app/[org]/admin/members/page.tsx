import { redirect } from "next/navigation";

/**
 * Members moved into the merged «کاربران و دسترسی» tab; keep the old URL
 * working for bookmarks and sidebar links from older deployments.
 */
export default async function LegacyMembersPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  redirect(`/${org}/admin/users?view=members`);
}
