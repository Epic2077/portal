import { redirect } from "next/navigation";

/**
 * The role matrix moved into the merged «کاربران و دسترسی» tab. The team and
 * person detail routes stay where they are (`permissions/teams/[id]`,
 * `permissions/people/[id]`) and are linked from that tab.
 */
export default async function LegacyPermissionsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  redirect(`/${org}/admin/users?view=access`);
}
