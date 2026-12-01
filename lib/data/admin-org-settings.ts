import "server-only";

import { redirect } from "next/navigation";

import { readOrgBranding } from "@/lib/auth/active-org";
import { currentOrganizationId, orgBasePath } from "@/lib/auth/org-path";
import { getMyAccess } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

export type OrgSettingsData = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  logoUrl: string | null;
  logoBackground: string | null;
  tagline: string | null;
};

/**
 * Branding/settings of the current org. Requires full `org.manage` (owner by
 * default); the row itself is readable by any member, hence the explicit guard.
 */
export async function getOrgSettings(): Promise<OrgSettingsData> {
  const access = await getMyAccess();
  if (access.scopes["org.manage"] !== "all") {
    redirect((await orgBasePath()) || "/orgs");
  }

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    redirect("/orgs");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("id, name, slug, plan, settings")
    .eq("id", organizationId)
    .maybeSingle();

  if (error || !data) {
    throw new Error(
      `Failed to load organization settings: ${error?.message ?? "not found"}`,
    );
  }

  const branding = readOrgBranding(data.settings);

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    plan: data.plan,
    logoUrl: branding.logoUrl,
    logoBackground: branding.logoBackground,
    tagline: branding.tagline,
  };
}
