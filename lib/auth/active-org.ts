import "server-only";

import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { getClaims } from "@/lib/auth/session";
import { toAppRole, type AppRole } from "@/lib/auth/roles";
import {
  readOrgModules,
  readOrgProfile,
  type OrgModules,
} from "@/lib/org/modules";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

export type OrgSummary = {
  id: string;
  slug: string;
  name: string;
  role: AppRole;
  status: string;
  isCurrent: boolean;
  isDefault: boolean;
  /** Custom org logo; null means "render the portal logo". */
  logoUrl: string | null;
  /** Colour behind the logo tile; null means transparent. */
  logoBackground: string | null;
};

export type ActiveOrganization = {
  id: string;
  slug: string;
  name: string;
  role: AppRole;
  settings: Json;
  logoUrl: string | null;
  logoBackground: string | null;
  tagline: string | null;
  website: string | null;
  industry: string | null;
  description: string | null;
  onboardedAt: string | null;
  modules: OrgModules;
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Branding keys live in `organizations.settings`. */
export function readOrgBranding(settings: unknown): {
  logoUrl: string | null;
  logoBackground: string | null;
  tagline: string | null;
} {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return { logoUrl: null, logoBackground: null, tagline: null };
  }

  const record = settings as Record<string, unknown>;
  const logoUrl =
    typeof record.logo_url === "string" ? record.logo_url.trim() : "";
  const tagline =
    typeof record.tagline === "string" ? record.tagline.trim() : "";
  const rawColor =
    typeof record.background_color === "string"
      ? record.background_color.trim()
      : "";

  return {
    logoUrl: logoUrl || null,
    logoBackground: HEX_COLOR.test(rawColor) ? rawColor : null,
    tagline: tagline || null,
  };
}

/**
 * The caller's memberships for the org switcher / picker. Only rows this user
 * belongs to are returned by `my_organizations()`.
 */
export const listMyOrganizations = cache(async (): Promise<OrgSummary[]> => {
  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_organizations");
  if (error) {
    // Never hide this: an empty list sends the user to the picker, so a broken
    // RPC has to be visible in the server logs. `error` often serialises as {}.
    const reason =
      typeof error === "object" && error && "message" in error
        ? String((error as { message?: unknown }).message)
        : String(error);
    console.error(
      `my_organizations failed (${reason || "unknown error"}), using the direct fallback`,
    );
    return listMyOrganizationsFallback();
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    role: toAppRole(row.role),
    status: row.status,
    isCurrent: row.is_current,
    isDefault: row.is_default,
    logoUrl: row.logo_url ?? null,
    logoBackground: HEX_COLOR.test(row.logo_background ?? "")
      ? (row.logo_background as string)
      : null,
  }));
});

/**
 * Stopgap for installs where `my_organizations()` still errors (its fallback in
 * `current_organization_id()` used `min(uuid)`, which Postgres does not have).
 * That bug also breaks header-less reads of `organization_members`, so this
 * path only touches `organizations` (RLS: `is_org_member`) and resolves the
 * role through `my_organization_by_slug()`, neither of which needs the org
 * header. Remove once the fix migration is applied everywhere.
 */
async function listMyOrganizationsFallback(): Promise<OrgSummary[]> {
  const supabase = await createClient();
  const { data: organizations, error } = await supabase
    .from("organizations")
    .select("id, slug, name, settings")
    .eq("status", "active")
    .order("name");

  if (error || !organizations?.length) {
    return [];
  }

  const rows: OrgSummary[] = [];
  for (const org of organizations) {
    const { data } = await supabase.rpc("my_organization_by_slug", {
      p_slug: org.slug,
    });
    const membership = data?.[0];
    if (!membership || membership.status !== "active") {
      continue;
    }

    rows.push({
      id: org.id,
      slug: org.slug,
      name: org.name,
      role: toAppRole(membership.role),
      status: membership.status,
      isCurrent: false,
      isDefault: false,
      logoUrl: readOrgBranding(org.settings).logoUrl,
      logoBackground: readOrgBranding(org.settings).logoBackground,
    });
  }

  return rows;
}

/**
 * Resolve `/{org}` to an organization the caller may enter. Returns null for
 * unknown slugs, non-members, suspended memberships and suspended orgs — the
 * layout turns that into a 404 so the existence of other orgs never leaks.
 */
export const getActiveOrganization = cache(
  async (slug: string): Promise<ActiveOrganization | null> => {
    await connection();

    const claims = await getClaims();
    if (!claims) {
      return null;
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("my_organization_by_slug", {
      p_slug: slug,
    });
    if (error) {
      return null;
    }

    const row = data?.[0];
    if (!row || row.status !== "active") {
      return null;
    }

    const branding = readOrgBranding(row.settings);
    const profile = readOrgProfile(row.settings);

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      role: toAppRole(row.role),
      settings: row.settings,
      logoUrl: branding.logoUrl,
      logoBackground: branding.logoBackground,
      tagline: branding.tagline,
      website: profile.website,
      industry: profile.industry,
      description: profile.description,
      onboardedAt: profile.onboardedAt,
      modules: readOrgModules(row.settings),
    };
  },
);

export const canCreateOrganization = cache(async (): Promise<boolean> => {
  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("can_create_organization");
  return !error && data === true;
});

export async function requireActiveOrganization(
  slug: string,
): Promise<ActiveOrganization> {
  const org = await getActiveOrganization(slug);
  if (!org) {
    notFound();
  }
  return org;
}
