import "server-only";

import { requireFullCapability } from "@/lib/auth/permissions";
import { currentOrganizationId } from "@/lib/auth/org-path";
import { isMissingRelation } from "@/lib/data/errors";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminOrgEvent = {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  isMain: boolean;
  /** Computed server-side so components never call Date.now() while rendering. */
  isPast: boolean;
};

export type AdminEventsData = {
  /** False until the org-events migration has been applied. */
  available: boolean;
  events: AdminOrgEvent[];
};

/**
 * All organization events for the management tab. Ordered main → upcoming →
 * past so the list matches what people see on /org.
 */
export async function getAdminEvents(): Promise<AdminEventsData> {
  await requireFullCapability("org.events.manage");

  const admin = createAdminClient();
  const orgId = await currentOrganizationId();
  if (!orgId) {
    return { available: false, events: [] };
  }

  const { data, error } = await admin
    .from("org_events")
    .select("id, title, description, starts_at, is_main")
    .eq("organization_id", orgId)
    .limit(200);

  if (error) {
    if (isMissingRelation(error)) {
      return { available: false, events: [] };
    }
    throw new Error(`Failed to load org events: ${error.message}`);
  }

  const now = Date.now();
  const events: AdminOrgEvent[] = (data ?? []).map((event) => ({
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.starts_at,
    isMain: event.is_main,
    isPast: Date.parse(event.starts_at) < now,
  }));

  events.sort((a, b) => {
    if (a.isMain !== b.isMain) return a.isMain ? -1 : 1;
    const aAt = Date.parse(a.startsAt);
    const bAt = Date.parse(b.startsAt);
    const aPast = aAt < now;
    const bPast = bAt < now;
    if (aPast !== bPast) return aPast ? 1 : -1;
    return aPast ? bAt - aAt : aAt - bAt;
  });

  return { available: true, events };
}
