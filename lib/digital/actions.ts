"use server";

import type { AdminFormState } from "@/lib/admin/types";
import { revalidateOrg } from "@/lib/auth/org-path";
import { requireCapability } from "@/lib/auth/permissions";
import { provisionConfig } from "@/lib/digital/provision";

/** Employee self-service: create the config allowed by their quota. */
export async function createMyConfig(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  // The employee form carries no fields; submitting it is the whole request.
  void formData;
  const access = await requireCapability("config.view");
  const result = await provisionConfig({
    actor: access,
    targetUserId: access.userId,
    mode: "self",
  });

  if (!result.ok) {
    return { error: result.message };
  }

  await revalidateOrg();
  return { ok: `کانفیگ «${result.email}» ساخته شد.` };
}
