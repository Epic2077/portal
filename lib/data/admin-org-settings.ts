import "server-only";

import { redirect } from "next/navigation";

import { readOrgBranding } from "@/lib/auth/active-org";
import { currentOrganizationId, orgBasePath } from "@/lib/auth/org-path";
import { getMyAccessForOrg } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";
import {
  readOrgHome,
  readOrgModules,
  readOrgProfile,
  type OrgHome,
  type OrgModules,
} from "@/lib/org/modules";
import { createClient } from "@/lib/supabase/server";

export type OrgSettingsData = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  createdById: string | null;
  /** Only the org creator may delete it; everyone else sees no danger zone. */
  canDelete: boolean;
  logoUrl: string | null;
  logoBackground: string | null;
  tagline: string | null;
  website: string | null;
  industry: string | null;
  description: string | null;
  onboardedAt: string | null;
  modules: OrgModules;
  home: OrgHome;
};

/**
 * Branding/settings of the current org. Requires full `org.manage` (owner by
 * default); the row itself is readable by any member, hence the explicit guard.
 */
export async function getOrgSettings(): Promise<OrgSettingsData> {
  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    redirect("/orgs");
  }

  const access = await getMyAccessForOrg(organizationId);
  if (access.scopes["org.manage"] !== "all") {
    redirect((await orgBasePath()) || "/orgs");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("id, name, slug, plan, created_by, settings")
    .eq("id", organizationId)
    .maybeSingle();

  if (error || !data) {
    throw new Error(
      `Failed to load organization settings: ${error?.message ?? "not found"}`,
    );
  }

  const branding = readOrgBranding(data.settings);
  const profile = readOrgProfile(data.settings);
  const viewer = await getCurrentProfile();

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    plan: data.plan,
    createdById: data.created_by,
    canDelete: Boolean(data.created_by && data.created_by === viewer.id),
    logoUrl: branding.logoUrl,
    logoBackground: branding.logoBackground,
    tagline: branding.tagline,
    website: profile.website,
    industry: profile.industry,
    description: profile.description,
    onboardedAt: profile.onboardedAt,
    modules: readOrgModules(data.settings),
    home: readOrgHome(data.settings),
  };
}
