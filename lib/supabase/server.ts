import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";

import { getSupabaseAnonKey, getSupabaseUrl } from "./env";
import type { Database } from "./types";

/**
 * Request-scoped Supabase client for Server Components, Server Actions and
 * Route Handlers. Create a new one per request; it is intentionally cheap.
 *
 * The tenant comes from the `x-organization-id` header stamped by `proxy.ts`
 * (validated against the caller's memberships by `current_organization_id()`),
 * or from the explicit `organizationId` argument. The browser never chooses it.
 */
export async function createClient(organizationId?: string) {
  const cookieStore = await cookies();
  const requestOrganizationId =
    organizationId ??
    (await headers()).get("x-organization-id") ??
    undefined;

  return createServerClient<Database>(getSupabaseUrl(), getSupabaseAnonKey(), {
    global: requestOrganizationId
      ? { headers: { "x-organization-id": requestOrganizationId } }
      : undefined,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy refreshes the session and writes the cookies on the
          // response instead, so this can be safely ignored.
        }
      },
    },
  });
}
