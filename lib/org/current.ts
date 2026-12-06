import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { currentOrganizationId, orgBasePath } from "@/lib/auth/org-path";
import {
  readOrgHome,
  readOrgModules,
  type OrgHome,
  type OrgModuleKey,
  type OrgModules,
} from "@/lib/org/modules";
import { createClient } from "@/lib/supabase/server";

export type CurrentOrg = {
  organizationId: string;
  modules: OrgModules;
  home: OrgHome;
};

/**
 * Modules/settings of the request's active org. Cached per request so every
 * guarded page and the layout share one read.
 */
export const getCurrentOrgModules = cache(
  async (): Promise<CurrentOrg | null> => {
    const organizationId = await currentOrganizationId();
    if (!organizationId) {
      return null;
    }

    const supabase = await createClient(organizationId);
    const { data, error } = await supabase
      .from("organizations")
      .select("settings")
      .eq("id", organizationId)
      .maybeSingle();

    if (error || !data) {
      return {
        organizationId,
        modules: readOrgModules(null),
        home: readOrgHome(null),
      };
    }

    return {
      organizationId,
      modules: readOrgModules(data.settings),
      home: readOrgHome(data.settings),
    };
  },
);

/**
 * Page guard for module-owned areas: a disabled module behaves like a missing
 * page (direct URLs land on the org home). Capability checks still apply
 * separately — modules hide features, capabilities authorize them.
 */
export async function requireOrgModule(key: OrgModuleKey): Promise<void> {
  const current = await getCurrentOrgModules();
  if (!current) {
    return;
  }
  if (!current.modules[key]) {
    redirect((await orgBasePath()) || "/orgs");
  }
}
