import "server-only";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

export const ORG_ID_HEADER = "x-organization-id";
export const ORG_SLUG_HEADER = "x-org-slug";

/**
 * The active tenant request headers are stamped by `proxy.ts` from the URL
 * segment and validated by `my_organization_by_slug()`; the layout repeats the
 * membership check and 404s. These helpers only read what already resolved.
 */
export async function orgBasePath(): Promise<string> {
  const slug = (await headers()).get(ORG_SLUG_HEADER);
  return slug ? `/${slug}` : "";
}

export async function currentOrganizationId(): Promise<string | null> {
  return (await headers()).get(ORG_ID_HEADER);
}

/** Revalidate the whole `/{org}` subtree (pages + actions). */
export async function revalidateOrg(): Promise<void> {
  const slug = (await headers()).get(ORG_SLUG_HEADER);
  if (slug) {
    revalidatePath(`/${slug}`, "layout");
  } else {
    revalidatePath("/", "layout");
  }
}
