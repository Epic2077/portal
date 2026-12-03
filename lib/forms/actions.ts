"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";

import type { AdminFormState } from "@/lib/admin/types";
import { getMyAccess } from "@/lib/auth/permissions";
import {
  currentOrganizationId,
  orgBasePath,
  revalidateOrg,
} from "@/lib/auth/org-path";
import {
  BUILTIN_FORM_TEMPLATES,
  FORM_ATTACHMENT_BUCKET,
  FORM_ATTACHMENT_MIME_TYPES,
  MAX_FORM_FILES,
  MAX_FORM_FILE_BYTES,
} from "@/lib/forms/templates";
import {
  FORM_TARGET_ROLES,
  normalizeFormFields,
  type FormFieldDef,
  type FormTemplate,
} from "@/lib/forms/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

type UploadTarget = { path: string; token: string } | { error: string };

type AttachmentPayload = {
  path: string;
  name: string;
  mime: string;
  size: number;
};

const SIGNATURE_DATA = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
const MAX_SIGNATURE_CHARS = 400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const MIME_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "text/plain": "txt",
  "application/zip": "zip",
};

function field(formData: FormData, name: string, max: number): string {
  return String(formData.get(name) ?? "")
    .trim()
    .slice(0, max);
}

function messageOf(error: unknown): string {
  if (typeof error === "object" && error && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return String(error ?? "");
}

function friendlyDecisionError(error: unknown): string {
  const message = messageOf(error);
  if (message.includes("self_decision")) {
    return "شما نمی‌توانید درخواست خودتان را تأیید کنید.";
  }
  if (message.includes("invalid_status")) {
    return "این درخواست قبلاً بررسی شده یا در وضعیت قابل تغییر نیست.";
  }
  if (message.includes("not_allowed")) {
    return "دسترسی لازم برای این تصمیم را ندارید.";
  }
  if (message.includes("signature_required")) {
    return "نام و امضای خود را کامل کنید.";
  }
  if (message.includes("note_too_long")) {
    return "توضیح تصمیم بیش از حد طولانی است.";
  }
  if (message.includes("target_role_invalid")) {
    return "مقصد ارجاع را انتخاب کنید.";
  }
  return "ثبت تصمیم انجام نشد. دوباره تلاش کنید.";
}

function readSignature(
  formData: FormData,
  nameField: string,
  dataField: string,
): { name: string; data: string } | { error: string } {
  const name = field(formData, nameField, 120);
  const data = String(formData.get(dataField) ?? "");

  if (name.length < 2) {
    return { error: "نام و نام خانوادگی امضاکننده را وارد کنید." };
  }
  if (!SIGNATURE_DATA.test(data) || data.length > MAX_SIGNATURE_CHARS) {
    return { error: "امضا را در کادر مربوطه ثبت کنید." };
  }

  return { name, data };
}

function parseAttachments(
  raw: string,
  pathPrefix: string,
): AttachmentPayload[] | { error: string } {
  if (!raw) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: "پیوست‌ها معتبر نیستند. دوباره تلاش کنید." };
  }

  if (!Array.isArray(parsed) || parsed.length > MAX_FORM_FILES) {
    return { error: `حداکثر ${MAX_FORM_FILES} پیوست مجاز است.` };
  }

  const attachments: AttachmentPayload[] = [];
  const seen = new Set<string>();

  for (const entry of parsed) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return { error: "پیوست نامعتبر است." };
    }
    const record = entry as Record<string, unknown>;
    const path = typeof record.path === "string" ? record.path : "";
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const mime = typeof record.mime === "string" ? record.mime : "";
    const size = typeof record.size === "number" ? record.size : 0;

    if (!path.startsWith(pathPrefix) || seen.has(path)) {
      return { error: "مسیر پیوست معتبر نیست." };
    }
    if (!name || name.length > 180) {
      return { error: "نام فایل معتبر نیست." };
    }
    if (
      !FORM_ATTACHMENT_MIME_TYPES.includes(
        mime as (typeof FORM_ATTACHMENT_MIME_TYPES)[number],
      )
    ) {
      return { error: "نوع یکی از فایل‌ها پشتیبانی نمی‌شود." };
    }
    if (size <= 0 || size > MAX_FORM_FILE_BYTES) {
      return { error: "حجم هر فایل باید کمتر از ۵ مگابایت باشد." };
    }

    seen.add(path);
    attachments.push({ path, name, mime, size });
  }

  return attachments;
}

async function removeUploaded(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const admin = createAdminClient();
    await admin.storage.from(FORM_ATTACHMENT_BUCKET).remove(paths);
  } catch (error) {
    console.error("removeUploaded failed", error);
  }
}

async function resolveTemplate(slug: string): Promise<FormTemplate | null> {
  const builtin = BUILTIN_FORM_TEMPLATES.find(
    (template) => template.slug === slug,
  );

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("form_types")
    .select("id, slug, title, description, fields, is_active, sort_order")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!error && data) {
    const fields = normalizeFormFields(data.fields);
    if (fields.length > 0) {
      return {
        id: data.id,
        slug: data.slug,
        title: data.title,
        description: data.description ?? "",
        fields,
        builtin: false,
        isActive: data.is_active,
        sortOrder: data.sort_order,
      };
    }
  }

  return builtin ?? null;
}

function cleanFieldValue(
  definition: FormFieldDef,
  raw: unknown,
): { value: unknown } | { error: string } {
  const empty =
    raw === undefined ||
    raw === null ||
    (typeof raw === "string" && raw.trim() === "");

  if (empty) {
    if (definition.required) {
      return { error: `«${definition.label}» را تکمیل کنید.` };
    }
    return { value: null };
  }

  switch (definition.type) {
    case "text": {
      const value = String(raw).trim().slice(0, definition.maxLength ?? 500);
      if (definition.required && value.length === 0) {
        return { error: `«${definition.label}» را تکمیل کنید.` };
      }
      return { value: value || null };
    }
    case "textarea": {
      const value = String(raw).trim().slice(0, definition.maxLength ?? 4000);
      if (definition.required && value.length === 0) {
        return { error: `«${definition.label}» را تکمیل کنید.` };
      }
      return { value: value || null };
    }
    case "date": {
      const value = String(raw).trim();
      if (!DATE.test(value)) {
        return { error: `«${definition.label}» باید تاریخ معتبر باشد.` };
      }
      return { value };
    }
    case "select": {
      const value = String(raw).trim();
      if (definition.options?.length && !definition.options.includes(value)) {
        return { error: `گزینه «${definition.label}» معتبر نیست.` };
      }
      return { value: value || null };
    }
    case "checkbox":
      return { value: raw === true || raw === "true" || raw === "on" };
    case "number": {
      const value = Number(raw);
      if (!Number.isFinite(value)) {
        return { error: `«${definition.label}» باید عدد باشد.` };
      }
      return { value };
    }
    default:
      return { error: "نوع فیلد پشتیبانی نمی‌شود." };
  }
}

/** Signed upload URL for one attachment; the browser uploads straight to storage. */
export async function createFormUploadTarget(input: {
  name: string;
  mime: string;
  size: number;
}): Promise<UploadTarget> {
  const access = await getMyAccess();
  if (!access.hasAccess("forms.view")) {
    return { error: "دسترسی ثبت درخواست را ندارید." };
  }

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    return { error: "سازمان فعال مشخص نیست." };
  }

  const name = String(input?.name ?? "").trim();
  const mime = String(input?.mime ?? "");
  const size = Number(input?.size ?? 0);
  const extension = MIME_EXTENSIONS[mime];

  if (!extension) {
    return { error: "نوع فایل پشتیبانی نمی‌شود." };
  }
  if (size <= 0 || size > MAX_FORM_FILE_BYTES) {
    return { error: "حجم هر فایل باید کمتر از ۵ مگابایت باشد." };
  }
  if (name.length === 0 || name.length > 180) {
    return { error: "نام فایل معتبر نیست." };
  }

  try {
    const admin = createAdminClient();
    const path = `${organizationId}/${access.userId}/${randomUUID()}.${extension}`;
    const { data, error } = await admin.storage
      .from(FORM_ATTACHMENT_BUCKET)
      .createSignedUploadUrl(path);

    if (error || !data) {
      console.error("createFormUploadTarget failed", error);
      return {
        error:
          "بارگذاری پیوست هنوز فعال نیست. مهاجرت فرم‌ها را اعمال کنید یا بدون فایل ادامه دهید.",
      };
    }

    return { path: data.path, token: data.token };
  } catch (error) {
    console.error("createFormUploadTarget failed", error);
    return {
      error:
        "بارگذاری پیوست هنوز فعال نیست. مهاجرت فرم‌ها را اعمال کنید یا بدون فایل ادامه دهید.",
    };
  }
}

export async function submitFormRequest(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const access = await getMyAccess();
  if (!access.hasAccess("forms.view")) {
    return { error: "دسترسی ثبت درخواست را ندارید." };
  }

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    return { error: "سازمان فعال مشخص نیست." };
  }

  const slug = field(formData, "form_slug", 80);
  const template = await resolveTemplate(slug);
  if (!template) {
    return { error: "نوع فرم انتخاب‌شده معتبر نیست." };
  }

  const subject = field(formData, "subject", 160);
  if (subject.length < 2) {
    return { error: "موضوع درخواست را وارد کنید." };
  }

  const targetRole = field(formData, "target_role", 20);
  if (
    !FORM_TARGET_ROLES.includes(
      targetRole as (typeof FORM_TARGET_ROLES)[number],
    )
  ) {
    return { error: "مقصد ارجاع درخواست را انتخاب کنید." };
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = JSON.parse(String(formData.get("payload") ?? "{}"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { error: "اطلاعات فرم معتبر نیست." };
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return { error: "اطلاعات فرم معتبر نیست." };
  }

  const data: Record<string, unknown> = {};
  for (const definition of template.fields) {
    const cleaned = cleanFieldValue(definition, payload[definition.key]);
    if ("error" in cleaned) {
      return { error: cleaned.error };
    }
    data[definition.key] = cleaned.value;
  }

  const signature = readSignature(
    formData,
    "requester_signature_name",
    "requester_signature_data",
  );
  if ("error" in signature) {
    return { error: signature.error };
  }

  const attachments = parseAttachments(
    String(formData.get("attachments") ?? ""),
    `${organizationId}/${access.userId}/`,
  );
  if ("error" in attachments) {
    return { error: attachments.error };
  }

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("submit_form", {
    p_form_slug: template.slug,
    p_form_title: template.title,
    p_form_fields: template.fields as unknown as Json,
    p_subject: subject,
    p_data: data as Json,
    p_target_role: targetRole,
    p_requester_signature_name: signature.name,
    p_requester_signature_data: signature.data,
    p_attachments: attachments as unknown as Json,
  });

  if (error || !id) {
    console.error("submitFormRequest failed", error);
    await removeUploaded(attachments.map((attachment) => attachment.path));
    return { error: "ثبت درخواست انجام نشد. دوباره تلاش کنید." };
  }

  await revalidateOrg();
  const base = await orgBasePath();
  redirect(`${base}/forms/${id}`);
}

export async function decideManagerStep(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const access = await getMyAccess();
  if (
    !access.hasAccess("forms.approve") &&
    access.scopes["forms.manage"] !== "all"
  ) {
    return { error: "دسترسی تأیید مدیر تیم را ندارید." };
  }

  const id = field(formData, "id", 40);
  const decision = field(formData, "decision", 10);
  const targetRole = field(formData, "target_role", 20);

  if (!id) {
    return { error: "شناسه درخواست معتبر نیست." };
  }
  if (decision !== "approve" && decision !== "reject") {
    return { error: "تصمیم را انتخاب کنید." };
  }
  if (
    decision === "approve" &&
    !FORM_TARGET_ROLES.includes(
      targetRole as (typeof FORM_TARGET_ROLES)[number],
    )
  ) {
    return { error: "مقصد ارجاع درخواست را انتخاب کنید." };
  }

  const signature = readSignature(
    formData,
    "signature_name",
    "signature_data",
  );
  if ("error" in signature) {
    return { error: signature.error };
  }

  const note = field(formData, "note", 2000);
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_form_manager", {
    p_id: id,
    p_decision: decision,
    p_target_role: targetRole || "ceo",
    p_note: note,
    p_signature_name: signature.name,
    p_signature_data: signature.data,
  });

  if (error) {
    console.error("decideManagerStep failed", error);
    return { error: friendlyDecisionError(error) };
  }

  await revalidateOrg();
  return {
    ok:
      decision === "approve"
        ? "درخواست تأیید و به مقصد انتخاب‌شده ارجاع شد."
        : "درخواست رد شد.",
  };
}

export async function decideReviewStep(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const access = await getMyAccess();
  if (
    !access.hasAccess("forms.review") &&
    access.scopes["forms.manage"] !== "all"
  ) {
    return { error: "دسترسی بررسی نهایی را ندارید." };
  }

  const id = field(formData, "id", 40);
  const decision = field(formData, "decision", 10);

  if (!id) {
    return { error: "شناسه درخواست معتبر نیست." };
  }
  if (decision !== "approve" && decision !== "reject") {
    return { error: "تصمیم را انتخاب کنید." };
  }

  const signature = readSignature(
    formData,
    "signature_name",
    "signature_data",
  );
  if ("error" in signature) {
    return { error: signature.error };
  }

  const note = field(formData, "note", 2000);
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_form", {
    p_id: id,
    p_decision: decision,
    p_note: note,
    p_signature_name: signature.name,
    p_signature_data: signature.data,
  });

  if (error) {
    console.error("decideReviewStep failed", error);
    return { error: friendlyDecisionError(error) };
  }

  await revalidateOrg();
  return {
    ok: decision === "approve" ? "درخواست تأیید نهایی شد." : "درخواست رد شد.",
  };
}

export async function cancelFormRequest(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const id = field(formData, "id", 40);
  if (!id) {
    return { error: "شناسه درخواست معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_form", { p_id: id });

  if (error) {
    console.error("cancelFormRequest failed", error);
    return { error: friendlyDecisionError(error) };
  }

  await revalidateOrg();
  return { ok: "درخواست لغو شد." };
}

export async function deleteFormAttachment(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const access = await getMyAccess();
  const fileId = field(formData, "file_id", 40);
  if (!fileId) {
    return { error: "شناسه فایل معتبر نیست." };
  }

  const supabase = await createClient();
  const { data: file, error: fileError } = await supabase
    .from("form_files")
    .select("id, submission_id, storage_path, uploaded_by")
    .eq("id", fileId)
    .maybeSingle();

  if (fileError || !file) {
    return { error: "پیوست پیدا نشد." };
  }
  if (file.uploaded_by !== access.userId) {
    return { error: "فقط ثبت‌کننده درخواست می‌تواند پیوست را حذف کند." };
  }

  const { data: submission } = await supabase
    .from("form_submissions")
    .select("status, requester_id")
    .eq("id", file.submission_id)
    .maybeSingle();

  if (
    !submission ||
    submission.requester_id !== access.userId ||
    (submission.status !== "pending_manager" &&
      submission.status !== "pending_review")
  ) {
    return { error: "در این مرحله امکان حذف پیوست وجود ندارد." };
  }

  const { error } = await supabase
    .from("form_files")
    .delete()
    .eq("id", fileId);

  if (error) {
    console.error("deleteFormAttachment failed", error);
    return { error: "حذف پیوست انجام نشد." };
  }

  await removeUploaded([file.storage_path]);
  await revalidateOrg();
  return { ok: "پیوست حذف شد." };
}
