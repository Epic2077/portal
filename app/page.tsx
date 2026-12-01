import { redirect } from "next/navigation";
import { connection } from "next/server";

import { listMyOrganizations } from "@/lib/auth/active-org";
import { getClaims } from "@/lib/auth/session";

/** `/` opens the default organization, else the first active one, else `/orgs`. */
export const instant = false;

export default async function RootPage() {
  await connection();

  const claims = await getClaims();
  if (!claims) {
    redirect("/login");
  }

  const orgs = await listMyOrganizations();
  const active = orgs.filter((org) => org.status === "active");
  const target = active.find((org) => org.isDefault) ?? active[0];
  redirect(target ? `/${target.slug}` : "/orgs");
}
