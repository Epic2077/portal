import { redirect } from "next/navigation";
import { connection } from "next/server";

import { orgBasePath } from "@/lib/auth/org-path";
import { requireOrgModule } from "@/lib/org/current";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The day list now lives on the lunch tab (`/admin/lunch?view=daily`); this keeps
 * old bookmarks working.
 */
export default async function LegacyDailyLunchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  await requireOrgModule("lunch");

  const [params, base] = await Promise.all([searchParams, orgBasePath()]);
  const search = new URLSearchParams({ view: "daily" });

  for (const [key, value] of Object.entries(params)) {
    if (key === "view") continue;
    const first = Array.isArray(value) ? value[0] : value;
    if (first) search.set(key, first);
  }

  redirect(`${base}/admin/lunch?${search.toString()}`);
}
