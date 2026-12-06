"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";

import { currentOrganizationId, orgBasePath, revalidateOrg } from "@/lib/auth/org-path";
import { getMyAccess, getMyAccessForOrg } from "@/lib/auth/permissions";
import {
  ORG_MODULE_KEYS,
  type OrgModules,
} from "@/lib/org/modules";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

const URL_PATTERN = /^https:\/\/[^\s]+$/i;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const INVITE_ROLES = ["employee", "manager", "ceo", "admin"] as const;

const payloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "نام سازمان باید حداقل ۲ نویسه باشد.")
    .max(120, "نام سازمان بیش از حد طولانی است."),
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

export type OnboardingResult = { ok: true } | { ok: false; message: string };

export type OnboardingPeopleResult =
  | { ok: true; message: string; inviteUrl?: string }
  | { ok: false; message: string };

function normalizeModules(raw: Record<string, boolean>): OrgModules {
  const modules = {} as OrgModules;
  for (const key of ORG_MODULE_KEYS) {
    modules[key] = raw[key] !== false;
  }
  return modules;
}

function normalizeSettings(settings: Json | null): Record<string, Json> {
  if (settings && typeof settings === "object" && !Array.isArray(settings)) {
    return { ...(settings as Record<string, Json>) };
  }
  return {};
}

async function requireOrgManager(organizationId?: string) {
  const id = organizationId ?? (await currentOrganizationId());
  if (!id) {
    return null;
  }
  // The creation wizard is not under `/{org}`, so it passes the org explicitly;
  // the capability is still resolved inside that org (never trusted from the UI).
  const access = organizationId
    ? await getMyAccessForOrg(organizationId)
    : await getMyAccess();
  if (access.scopes["org.manage"] !== "all") {
    return null;
  }
  return { organizationId: id, access };
}

/** One-shot wizard submit: company profile, modules and branding. */
export async function saveOrganizationOnboarding(
  input: unknown,
): Promise<OnboardingResult> {
  const context = await requireOrgManager();
  if (!context) {
    return {
      ok: false,
      message: "برای تکمیل راه‌اندازی به دسترسی مدیریت سازمان نیاز دارید.",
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

  const supabase = await createClient(context.organizationId);
  const { data: row, error: readError } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", context.organizationId)
    .maybeSingle();

  if (readError || !row) {
    return { ok: false, message: "تنظیمات سازمان خوانده نشد." };
  }

  const settings = normalizeSettings(row.settings);

  const assign = (key: string, value: string) => {
    if (value) settings[key] = value;
    else delete settings[key];
  };

  assign("website", data.website);
  assign("industry", data.industry);
  assign("description", data.description);
  assign("tagline", data.tagline);
  assign("logo_url", data.logoUrl);
  assign("background_color", data.logoBackground);
  settings.modules = normalizeModules(data.modules);
  settings.onboarded_at = new Date().toISOString();

  const { error: writeError } = await supabase
    .from("organizations")
    .update({ name: data.name, settings })
    .eq("id", context.organizationId);

  if (writeError) {
    console.error("saveOrganizationOnboarding failed", writeError);
    return { ok: false, message: "ذخیره تنظیمات انجام نشد. دوباره تلاش کنید." };
  }

  await revalidateOrg();
  return { ok: true };
}

/** «بعداً» — mark the wizard as seen without changing anything else. */export async function dismissOrganizationOnboarding(): Promise<OnboardingResult> {
  const context = await requireOrgManager();
  if (!context) {
    return { ok: false, message: "دسترسی لازم را ندارید." };
  }

  const supabase = await createClient(context.organizationId);
  const { data: row, error } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", context.organizationId)
    .maybeSingle();

  if (error || !row) {
    return { ok: false, message: "تنظیمات سازمان خوانده نشد." };
  }

  const settings = normalizeSettings(row.settings);
  if (typeof settings.onboarded_at !== "string") {
    settings.onboarded_at = new Date().toISOString();
    const { error: writeError } = await supabase
      .from("organizations")
      .update({ settings })
      .eq("id", context.organizationId);
    if (writeError) {
      return { ok: false, message: "ذخیره تنظیمات انجام نشد." };
    }
  }

  await revalidateOrg();
  return { ok: true };
}

/** Create a team from the people step (no manager yet). */
export async function createOnboardingTeam(
  name: string,
  organizationId?: string,
): Promise<OnboardingPeopleResult> {
  const context = await requireOrgManager(organizationId);
  if (!context) {
    return { ok: false, message: "دسترسی لازم را ندارید." };
  }

  const trimmed = String(name ?? "")
    .trim()
    .slice(0, 80);
  if (trimmed.length < 2) {
    return { ok: false, message: "نام تیم باید حداقل ۲ نویسه باشد." };
  }

  const supabase = await createClient(context.organizationId);
  const { error } = await supabase
    .from("departments")
    .insert({ name: trimmed, manager_id: null });

  if (error) {
    console.error("createOnboardingTeam failed", error);
    if (error.code === "23505") {
      return { ok: false, message: "تیمی با این نام از قبل وجود دارد." };
    }
    return { ok: false, message: "ساخت تیم انجام نشد." };
  }

  await revalidateOrg();
  return { ok: true, message: `تیم «${trimmed}» ساخته شد.` };
}

/** Create a member invite link; returns the share URL instead of redirecting. */
export async function createOnboardingInvite(input: {
  role: string;
  maxUses: number;
  expiresInDays: number;
  organizationId?: string;
}): Promise<OnboardingPeopleResult> {
  const organizationId =
    input.organizationId ?? (await currentOrganizationId());
  if (!organizationId) {
    return { ok: false, message: "سازمان فعال مشخص نیست." };
  }

  const access = input.organizationId
    ? await getMyAccessForOrg(organizationId)
    : await getMyAccess();
  if (access.scopes["org.members.invite"] !== "all") {
    return { ok: false, message: "برای ساخت لینک دعوت دسترسی کامل لازم است." };
  }

  const role = INVITE_ROLES.includes(
    input.role as (typeof INVITE_ROLES)[number],
  )
    ? input.role
    : "employee";
  const maxUses = Math.min(500, Math.max(1, Math.round(Number(input.maxUses) || 1)));
  const expiresInDays = Math.min(
    30,
    Math.max(1, Math.round(Number(input.expiresInDays) || 7)),
  );

  // The raw token is shown once; only its md5 digest is stored (in SQL).
  const token = randomBytes(24).toString("base64url");
  const supabase = await createClient(organizationId);
  const { error } = await supabase.rpc("create_organization_invite", {
    p_token: token,
    p_role: role,
    p_email: null,
    p_employee_code: null,
    p_max_uses: maxUses,
    p_expires_in_days: expiresInDays,
  });

  if (error) {
    console.error("createOnboardingInvite failed", error);
    if (error.message.includes("forbidden")) {
      return { ok: false, message: "برای ساخت لینک دعوت دسترسی ندارید." };
    }
    return { ok: false, message: "ساخت لینک دعوت انجام نشد." };
  }

  await revalidateOrg();
  const base = await orgBasePath();
  return {
    ok: true,
    message: "لینک دعوت ساخته شد.",
    inviteUrl: `${base}/join/${token}`,
  };
}

const LOGO_BUCKET = "org-assets";
const LOGO_PUBLIC_MARKER = `/storage/v1/object/public/${LOGO_BUCKET}/`;
const MAX_LOGO_BYTES = 512 * 1024;
const LOGO_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

export type OnboardingLogoResult =
  | { ok: true; url: string }
  | { ok: false; message: string };

/** Upload the logo that is already saved for the org. */
function bucketPathFromUrl(url: string | null): string | null {
  if (!url) return null;
  const index = url.indexOf(LOGO_PUBLIC_MARKER);
  if (index < 0) return null;
  return decodeURIComponent(url.slice(index + LOGO_PUBLIC_MARKER.length));
}

export async function uploadOnboardingLogo(
  formData: FormData,
): Promise<OnboardingLogoResult> {
  const explicitOrg = String(formData.get("organization_id") ?? "").trim();
  const context = await requireOrgManager(explicitOrg || undefined);
  if (!context) {
    return { ok: false, message: "دسترسی لازم را ندارید." };
  }

  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "ابتدا یک فایل تصویری انتخاب کنید." };
  }
  if (file.size > MAX_LOGO_BYTES) {
    return { ok: false, message: "حجم لوگو باید کمتر از ۵۱۲ کیلوبایت باشد." };
  }

  const extension = LOGO_EXTENSIONS[file.type];
  if (!extension) {
    return { ok: false, message: "فقط PNG، JPG، WebP یا SVG مجاز است." };
  }

  const supabase = await createClient(context.organizationId);
  const { data: row, error: readError } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", context.organizationId)
    .maybeSingle();

  if (readError || !row) {
    return { ok: false, message: "تنظیمات سازمان خوانده نشد." };
  }

  const admin = createAdminClient();
  const path = `${context.organizationId}/${randomUUID()}.${extension}`;
  const { error: uploadError } = await admin.storage
    .from(LOGO_BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    console.error("uploadOnboardingLogo failed", uploadError);
    return { ok: false, message: "بارگذاری لوگو انجام نشد. دوباره تلاش کنید." };
  }

  const { data: publicUrlData } = admin.storage
    .from(LOGO_BUCKET)
    .getPublicUrl(path);
  const url = publicUrlData.publicUrl;

  const settings = normalizeSettings(row.settings);
  const previousPath = bucketPathFromUrl(
    typeof settings.logo_url === "string" ? settings.logo_url : null,
  );
  settings.logo_url = url;

  const { error: writeError } = await supabase
    .from("organizations")
    .update({ settings })
    .eq("id", context.organizationId);

  if (writeError) {
    await admin.storage.from(LOGO_BUCKET).remove([path]);
    return { ok: false, message: "ذخیره لوگو انجام نشد." };
  }

  if (previousPath) {
    await admin.storage.from(LOGO_BUCKET).remove([previousPath]);
  }

  await revalidateOrg();
  return { ok: true, url };
}
