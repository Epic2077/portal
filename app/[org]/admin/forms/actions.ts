"use server";

import { z } from "zod";

import type { AdminFormState } from "@/lib/admin/types";
import { getMyAccess } from "@/lib/auth/permissions";
import { revalidateOrg } from "@/lib/auth/org-path";
import { FORM_FIELD_TYPES } from "@/lib/forms/types";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

const FieldSchema = z
  .object({
    key: z
      .string()
      .trim()
      .regex(
        /^[a-z][a-z0-9_]{1,30}$/,
        "کلید فیلد باید با حرف لاتین شروع شود و فقط حروف کوچک، عدد و _ داشته باشد.",
      ),
    label: z.string().trim().min(1, "برچسب فیلد الزامی است.").max(120),
    type: z.enum(FORM_FIELD_TYPES),
    required: z.boolean().optional(),
    options: z
      .array(z.string().trim().min(1).max(120))
      .max(30, "حداکثر ۳۰ گزینه مجاز است.")
      .optional(),
    placeholder: z.string().trim().max(200).optional(),
    maxLength: z.number().int().min(1).max(5000).optional(),
    help: z.string().trim().max(300).optional(),
  })
  .superRefine((field, context) => {
    if (field.type === "select" && (!field.options || field.options.length === 0)) {
      context.addIssue({
        code: "custom",
        message: `فیلد «${field.label}» از نوع انتخابی است و باید گزینه داشته باشد.`,
      });
    }
  });

const FieldsSchema = z
  .array(FieldSchema)
  .min(1, "حداقل یک فیلد تعریف کنید.")
  .max(30, "حداکثر ۳۰ فیلد مجاز است.")
  .superRefine((fields, context) => {
    const seen = new Set<string>();
    for (const field of fields) {
      if (seen.has(field.key)) {
        context.addIssue({
          code: "custom",
          message: `کلید فیلد «${field.key}» تکراری است.`,
        });
      }
      seen.add(field.key);
    }
  });

const TemplateSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9][a-z0-9-]{1,60}$/,
      "شناسه باید با حرف/عدد لاتین شروع شود و فقط حروف کوچک، عدد و - داشته باشد.",
    ),
  title: z.string().trim().min(2, "عنوان فرم الزامی است.").max(120),
  description: z.string().trim().max(2000),
  sortOrder: z.coerce.number().int().min(0).max(10000),
  isActive: z.boolean(),
  fields: z.string().trim().min(2, "تعریف فیلدها الزامی است.").max(60000),
});

async function requireFormsManager() {
  const access = await getMyAccess();
  if (access.scopes["forms.manage"] !== "all") {
    return { error: "برای مدیریت فرم‌ها دسترسی کامل لازم است." } as const;
  }
  return { access } as const;
}

export async function saveFormType(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireFormsManager();
  if ("error" in context) {
    return { error: context.error };
  }

  const parsed = TemplateSchema.safeParse({
    id: String(formData.get("id") ?? "").trim() || undefined,
    slug: formData.get("slug"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    sortOrder: formData.get("sort_order") ?? 100,
    isActive: formData.get("is_active") === "on",
    fields: formData.get("fields"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "اطلاعات فرم معتبر نیست.",
    };
  }

  let fieldDefinitions: unknown;
  try {
    fieldDefinitions = JSON.parse(parsed.data.fields);
  } catch {
    return { error: "تعریف فیلدها باید JSON معتبر باشد." };
  }

  const fields = FieldsSchema.safeParse(fieldDefinitions);
  if (!fields.success) {
    return {
      error: fields.error.issues[0]?.message ?? "تعریف فیلدها معتبر نیست.",
    };
  }

  const supabase = await createClient();
  const payload = {
    slug: parsed.data.slug,
    title: parsed.data.title,
    description: parsed.data.description || null,
    fields: fields.data as unknown as Json,
    is_active: parsed.data.isActive,
    sort_order: parsed.data.sortOrder,
  };

  const { error } = parsed.data.id
    ? await supabase
        .from("form_types")
        .update(payload)
        .eq("id", parsed.data.id)
    : await supabase.from("form_types").insert(payload);

  if (error) {
    console.error("saveFormType failed", error);
    if (error.code === "23505") {
      return { error: "این شناسه قبلاً برای فرم دیگری ثبت شده است." };
    }
    return { error: "ذخیره قالب فرم انجام نشد." };
  }

  await revalidateOrg();
  return { ok: "قالب فرم ذخیره شد." };
}

export async function deleteFormType(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireFormsManager();
  if ("error" in context) {
    return { error: context.error };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { error: "شناسه قالب معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("form_types").delete().eq("id", id);

  if (error) {
    console.error("deleteFormType failed", error);
    return { error: "حذف قالب فرم انجام نشد." };
  }

  await revalidateOrg();
  return { ok: "قالب فرم حذف شد." };
}
