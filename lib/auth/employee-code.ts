import "server-only";

import { randomInt } from "node:crypto";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Ambiguous characters (0/o, 1/l/i) are left out: staff codes are read aloud and
 * typed by hand, and the code is also part of the synthetic login address
 * (`emp-<code>@<domain>`).
 */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Short, email-safe prefix so a generated code is recognizable as one. */
const PREFIX = "st";
const BODY_LENGTH = 6;

/** `st-4k9p2x` — matches the employee-code rules used by the admin forms. */
export function generateEmployeeCode(): string {
  let body = "";
  for (let index = 0; index < BODY_LENGTH; index += 1) {
    body += ALPHABET[randomInt(ALPHABET.length)];
  }
  return `${PREFIX}-${body}`;
}

/**
 * A staff code that no profile uses yet. Creation paths always call this
 * instead of asking the person for a code; the admin can change it later in
 * «کاربران».
 */
export async function generateAvailableEmployeeCode(): Promise<string> {
  const admin = createAdminClient();

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateEmployeeCode();
    const { data, error } = await admin
      .from("profiles")
      .select("id")
      .eq("employee_code", code)
      .limit(1);

    if (error) {
      console.error("generateAvailableEmployeeCode lookup failed", error);
      return code;
    }
    if (!data?.length) {
      return code;
    }
  }

  // Six random characters over a 31-letter alphabet make a collision on the
  // eighth attempt practically impossible; keep the last one instead of looping
  // forever and let the unique index decide.
  return generateEmployeeCode();
}
