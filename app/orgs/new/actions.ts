"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { canCreateOrganization } from "@/lib/auth/active-org";
import { requireUser } from "@/lib/auth/session";
import { ORG_MODULE_KEYS, type OrgModules } from "@/lib/org/modules";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

const SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;
const URL_PATTERN = /^https:\/\/[^\s]+$/i;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const payloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "نام سازمان باید حداقل ۲ نویسه باشد.")
    .max(120, "نام سازمان بیش از حد طولانی است."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      SLUG,
      "نشانی سازمان باید ۳ تا ۴۰ کاراکتر انگلیسی، عدد یا خط تیره باشد و با حرف یا عدد شروع شود.",
    ),
  website: z
    .string()
    .trim()
    .max(200, "نشانی وب‌سایت طولانی است.")
    .refine(
      (value) => value === "" || URL_PATTERN.test(value),
      "نشانی وب‌سایت باید با https:// شروع شود.",
    ),
  industry: z.string().trim().max(80),
  description: z.string().trim().max(1000, "توضیحات بیش از حد طولانی است."),
  tagline: z.string().trim().max(120, "زیرعنوان طولانی است."),
  logoUrl: z
    .string()
    .trim()
    .max(500, "نشانی لوگو طولانی است.")
    .refine(
      (value) =>
        value === "" || value.startsWith("/") || URL_PATTERN.test(value),
      "نشانی لوگو باید با / یا https:// شروع شود.",
    ),
  logoBackground: z.string().trim().max(7),
  modules: z.record(z.string(), z.boolean()),
});

export type CreateOrganizationResult =
  | { ok: true; organizationId: string; slug: string }
  | { ok: false; message: string };

function normalizeModules(raw: Record<string, boolean>): OrgModules {
  const modules = {} as OrgModules;
  for (const key of ORG_MODULE_KEYS) {
    modules[key] = raw[key] !== false;
  }
  return modules;
}

/**
 * Creates the organization from the creation questionnaire itself.
 *
 * New orgs are never left half-configured: the interview (company → features →
 * brand) is submitted in one call, the org is created, and its settings are
 * written immediately with `onboarded_at` set — so the very first dashboard
 * visit already has the right modules and branding. The optional people step
 * (teams + invite links) runs afterwards from the same wizard.
 */
export async function createOrganizationFromWizard(
  input: unknown,
): Promise<CreateOrganizationResult> {
  const user = await requireUser();
  if (!user) {
    return { ok: false, message: "برای ساخت سازمان باید وارد شوید." };
  }

  if (!(await canCreateOrganization())) {
    return {
      ok: false,
      message:
        "هر کاربر فقط می‌تواند یک سازمان رایگان بسازد. برای سازمان بیشتر با پشتیبانی تماس بگیرید.",
    };
  }

  const parsed = payloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات واردشده معتبر نیست.",
    };
  }

  const data = parsed.data;
  if (data.logoBackground && !HEX_COLOR.test(data.logoBackground)) {
    return { ok: false, message: "رنگ پشت لوگو معتبر نیست." };
  }

  const supabase = await createClient();
  const { data: created, error } = await supabase.rpc("create_organization", {
    p_name: data.name,
    p_slug: data.slug,
  });

  if (error) {
    console.error("createOrganizationFromWizard failed", error);
    if (error.message.includes("org_limit_reached")) {
      return {
        ok: false,
        message:
          "هر کاربر فقط می‌تواند یک سازمان رایگان بسازد. برای سازمان بیشتر با پشتیبانی تماس بگیرید.",
      };
    }
    if (error.message.includes("org_slug_taken")) {
      return {
        ok: false,
        message: "این نشانی قبلاً برای سازمان دیگری ثبت شده است.",
      };
    }
    if (error.message.includes("org_slug_invalid")) {
      return { ok: false, message: "نشانی سازمان معتبر نیست." };
    }
    if (error.message.includes("org_name_invalid")) {
      return { ok: false, message: "نام سازمان معتبر نیست." };
    }
    return { ok: false, message: "ساخت سازمان انجام نشد. دوباره تلاش کنید." };
  }

  const createdOrg = created as { id?: string; slug?: string } | null;
  if (!createdOrg?.id || !createdOrg.slug) {
    return {
      ok: false,
      message:
        "سازمان ساخته شد اما شناسه آن دریافت نشد. با پشتیبانی تماس بگیرید.",
    };
  }

  // `create_organization()` makes the caller the owner, so this write passes the
  // `org.manage` RLS policy of the new org (the id is passed explicitly because
  // the wizard lives outside `/{org}`).
  const orgClient = await createClient(createdOrg.id);
  const settings: Record<string, Json> = {
    modules: normalizeModules(data.modules),
    onboarded_at: new Date().toISOString(),
  };
  if (data.industry) settings.industry = data.industry;
  if (data.website) settings.website = data.website;
  if (data.description) settings.description = data.description;
  if (data.tagline) settings.tagline = data.tagline;
  if (data.logoUrl) settings.logo_url = data.logoUrl;
  if (data.logoBackground && data.logoBackground !== "#f4f4f5") {
    settings.background_color = data.logoBackground;
  }

  const { error: writeError } = await orgClient
    .from("organizations")
    .update({ name: data.name, settings })
    .eq("id", createdOrg.id);

  if (writeError) {
    console.error("createOrganizationFromWizard settings failed", writeError);
    return {
      ok: false,
      message:
        "سازمان ساخته شد اما ذخیره تنظیمات انجام نشد؛ از «تنظیمات سازمان» تکمیل کنید.",
    };
  }

  revalidatePath("/orgs");
  revalidatePath("/");
  revalidatePath(`/${createdOrg.slug}`, "layout");

  return { ok: true, organizationId: createdOrg.id, slug: createdOrg.slug };
}
