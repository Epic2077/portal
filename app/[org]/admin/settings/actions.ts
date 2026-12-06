"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { AdminFormState } from "@/lib/admin/types";
import { readOrgBranding } from "@/lib/auth/active-org";
import { currentOrganizationId, revalidateOrg } from "@/lib/auth/org-path";
import { getMyAccess } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ORG_MODULE_KEYS } from "@/lib/org/modules";
import type { Json } from "@/lib/supabase/types";

const BUCKET = "org-assets";
const PUBLIC_MARKER = `/storage/v1/object/public/${BUCKET}/`;
const MAX_LOGO_BYTES = 512 * 1024;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

const BrandingSchema = z.object({
  name: z.string().trim().min(2, "نام سازمان باید حداقل ۲ نویسه باشد.").max(120),
  logoUrl: z
    .string()
    .trim()
    .max(500, "نشانی لوگو طولانی است.")
    .refine(
      (value) =>
        value === "" ||
        value.startsWith("/") ||
        /^https:\/\/[^\s]+$/i.test(value),
      "نشانی لوگو باید با / یا https:// شروع شود.",
    ),
  tagline: z.string().trim().max(120, "زیرعنوان طولانی است."),
  website: z
    .string()
    .trim()
    .max(200, "نشانی وب‌سایت طولانی است.")
    .refine(
      (value) => value === "" || /^https:\/\/[^\s]+$/i.test(value),
      "نشانی وب‌سایت باید با https:// شروع شود.",
    ),
  industry: z.string().trim().max(80, "حوزه فعالیت طولانی است."),
  description: z.string().trim().max(1000, "توضیحات بیش از حد طولانی است."),
  logoBackground: z.string().trim().max(7),
  useDefaultLogoBackground: z.boolean(),
});

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

async function requireManageContext() {
  const access = await getMyAccess();
  if (access.scopes["org.manage"] !== "all") {
    return {
      error: "برای ویرایش تنظیمات سازمان دسترسی کامل لازم است.",
    } as const;
  }

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    return { error: "سازمان فعال مشخص نیست." } as const;
  }

  return { organizationId } as const;
}

function normalizeSettings(settings: Json | null): Record<string, Json> {
  if (settings && typeof settings === "object" && !Array.isArray(settings)) {
    return { ...(settings as Record<string, Json>) };
  }
  return {};
}

async function readSettings(
  organizationId: string,
): Promise<Record<string, Json> | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return normalizeSettings(data.settings);
}

/** Path of a logo that lives in our bucket, so old uploads can be cleaned up. */
function bucketPathFromUrl(url: string | null): string | null {
  if (!url) {
    return null;
  }
  const index = url.indexOf(PUBLIC_MARKER);
  if (index < 0) {
    return null;
  }
  return decodeURIComponent(url.slice(index + PUBLIC_MARKER.length));
}

async function writeSettings(
  organizationId: string,
  patch: { name?: string; settings: Record<string, Json> },
): Promise<AdminFormState> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("organizations")
    .update(patch)
    .eq("id", organizationId);

  if (error) {
    console.error("writeSettings failed", error);
    return { error: "ذخیره تنظیمات انجام نشد." };
  }

  await revalidateOrg();
  return { ok: "تنظیمات سازمان ذخیره شد." };
}

export async function updateOrganizationBranding(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireManageContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const parsed = BrandingSchema.safeParse({
    name: formData.get("name"),
    logoUrl: formData.get("logoUrl") ?? "",
    tagline: formData.get("tagline") ?? "",
    website: formData.get("website") ?? "",
    industry: formData.get("industry") ?? "",
    description: formData.get("description") ?? "",
    logoBackground: formData.get("logoBackground") ?? "",
    useDefaultLogoBackground: formData.get("useDefaultLogoBackground") === "on",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "اطلاعات واردشده معتبر نیست.",
    };
  }

  const settings = await readSettings(context.organizationId);
  if (!settings) {
    return { error: "تنظیمات سازمان خوانده نشد." };
  }

  if (parsed.data.logoUrl) {
    settings.logo_url = parsed.data.logoUrl;
  } else {
    // Empty input = back to the portal logo.
    delete settings.logo_url;
  }

  if (parsed.data.tagline) {
    settings.tagline = parsed.data.tagline;
  } else {
    delete settings.tagline;
  }

  if (parsed.data.website) {
    settings.website = parsed.data.website;
  } else {
    delete settings.website;
  }

  if (parsed.data.industry) {
    settings.industry = parsed.data.industry;
  } else {
    delete settings.industry;
  }

  if (parsed.data.description) {
    settings.description = parsed.data.description;
  } else {
    delete settings.description;
  }

  if (
    parsed.data.useDefaultLogoBackground ||
    !parsed.data.logoBackground
  ) {
    delete settings.background_color;
  } else if (HEX_COLOR.test(parsed.data.logoBackground)) {
    settings.background_color = parsed.data.logoBackground;
  } else {
    return { error: "رنگ پس‌زمینه لوگو باید کد هگز شش‌رقمی مثل #f4f4f5 باشد." };
  }

  return writeSettings(context.organizationId, {
    name: parsed.data.name,
    settings,
  });
}

/** Saves the general org preference (members' landing page). */
export async function updateOrganizationGeneral(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireManageContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const home = formData.get("home") === "tabs" ? "tabs" : "board";
  const settings = await readSettings(context.organizationId);
  if (!settings) {
    return { error: "تنظیمات سازمان خوانده نشد." };
  }

  settings.home = home;
  return writeSettings(context.organizationId, { settings });
}

const DeleteOrgSchema = z.object({
  slug: z.string().trim().min(1, "نشانی سازمان را وارد کنید.").max(40),
  acknowledge: z.boolean(),
});

/**
 * Soft-deletes the organization. Only the account that created the org may do
 * this; the row and all tenant data stay in the database, but the org is
 * archived and disappears for every member (RLS and the org resolvers only
 * accept `status = 'active'`).
 */
export async function deleteOrganization(input: {
  slug: string;
  acknowledge: boolean;
}): Promise<AdminFormState> {
  const access = await getMyAccess();
  if (access.scopes["org.manage"] !== "all") {
    return { error: "برای حذف سازمان به دسترسی مدیریت سازمان نیاز دارید." };
  }

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    return { error: "سازمان فعال مشخص نیست." };
  }

  const parsed = DeleteOrgSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "اطلاعات حذف معتبر نیست.",
    };
  }
  if (!parsed.data.acknowledge) {
    return { error: "تأیید حذف سازمان را علامت بزنید." };
  }

  const supabase = await createClient(organizationId);
  const { data: org, error: readError } = await supabase
    .from("organizations")
    .select("id, slug, status, created_by")
    .eq("id", organizationId)
    .maybeSingle();

  if (readError || !org) {
    return { error: "سازمان پیدا نشد." };
  }
  if (org.status !== "active") {
    return { error: "این سازمان قبلاً حذف شده است." };
  }
  // Strictly the creator: an owner promoted later cannot delete it.
  if (!org.created_by || org.created_by !== access.userId) {
    return { error: "فقط سازنده سازمان می‌تواند آن را حذف کند." };
  }
  if (parsed.data.slug.toLowerCase() !== org.slug) {
    return { error: "نشانی سازمان را دقیقاً مطابق نامک وارد کنید." };
  }

  const { error: archiveError } = await supabase.rpc("archive_organization", {
    p_organization_id: organizationId,
  });

  if (archiveError) {
    console.error("deleteOrganization failed", archiveError);
    if (archiveError.message.includes("only_org_creator_can_delete")) {
      return { error: "فقط سازنده سازمان می‌تواند آن را حذف کند." };
    }
    if (archiveError.message.includes("organization_not_active")) {
      return { error: "این سازمان قبلاً حذف شده است." };
    }
    return { error: "حذف سازمان انجام نشد. دوباره تلاش کنید." };
  }

  revalidatePath("/orgs");
  revalidatePath("/");
  redirect("/orgs");
}

/** Turns organization modules on/off from the settings page. */
export async function updateOrganizationModules(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireManageContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const settings = await readSettings(context.organizationId);
  if (!settings) {
    return { error: "تنظیمات سازمان خوانده نشد." };
  }

  const modules: Record<string, boolean> = {};
  for (const key of ORG_MODULE_KEYS) {
    modules[key] = formData.get(`module_${key}`) === "on";
  }
  settings.modules = modules;

  return writeSettings(context.organizationId, { settings });
}

export async function uploadOrgLogo(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireManageContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "ابتدا یک فایل تصویری انتخاب کنید." };
  }

  if (file.size > MAX_LOGO_BYTES) {
    return { error: "حجم لوگو باید کمتر از ۵۱۲ کیلوبایت باشد." };
  }

  const extension = EXTENSIONS[file.type];
  if (!extension) {
    return { error: "فقط PNG، JPG، WebP یا SVG مجاز است." };
  }

  const settings = await readSettings(context.organizationId);
  if (!settings) {
    return { error: "تنظیمات سازمان خوانده نشد." };
  }

  const admin = createAdminClient();
  const path = `${context.organizationId}/${randomUUID()}.${extension}`;
  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    console.error("uploadOrgLogo failed", uploadError);
    return { error: "بارگذاری لوگو انجام نشد. دوباره تلاش کنید." };
  }

  const { data: publicUrlData } = admin.storage.from(BUCKET).getPublicUrl(path);
  const previousPath = bucketPathFromUrl(readOrgBranding(settings).logoUrl);

  settings.logo_url = publicUrlData.publicUrl;

  const result = await writeSettings(context.organizationId, { settings });

  if (result && "error" in result) {
    // Do not leave an orphan object behind when the row update fails.
    await admin.storage.from(BUCKET).remove([path]);
    return result;
  }

  if (previousPath) {
    await admin.storage.from(BUCKET).remove([previousPath]);
  }

  return { ok: "لوگوی سازمان به‌روز شد." };
}

export async function resetOrgLogo(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  if (formData.get("confirm") !== "1") {
    return { error: "تأیید بازنشانی لوگو لازم است." };
  }

  const context = await requireManageContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const settings = await readSettings(context.organizationId);
  if (!settings) {
    return { error: "تنظیمات سازمان خوانده نشد." };
  }

  const previousPath = bucketPathFromUrl(readOrgBranding(settings).logoUrl);
  delete settings.logo_url;

  const result = await writeSettings(context.organizationId, { settings });

  if (result && "error" in result) {
    return result;
  }

  if (previousPath) {
    const admin = createAdminClient();
    await admin.storage.from(BUCKET).remove([previousPath]);
  }

  return { ok: "لوگو به حالت پیش‌فرض برگشت." };
}
