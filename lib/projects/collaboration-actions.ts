"use server";

import { randomUUID } from "node:crypto";

import type { AdminFormState } from "@/lib/admin/types";
import { currentOrganizationId, revalidateOrg } from "@/lib/auth/org-path";
import { getMyAccess } from "@/lib/auth/permissions";
import { isMissingRelation } from "@/lib/data/errors";
import {
  MAX_PROJECT_TASK_ATTACHMENT_BYTES,
  PROJECT_TASK_ATTACHMENT_BUCKET,
  PROJECT_TASK_ATTACHMENT_MIME_TYPES,
} from "@/lib/projects/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIME_EXTENSIONS: Record<
  (typeof PROJECT_TASK_ATTACHMENT_MIME_TYPES)[number],
  string
> = {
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

type UploadTarget = { path: string; token: string } | { error: string };
type UploadInput = {
  taskId: string;
  name: string;
  mime: (typeof PROJECT_TASK_ATTACHMENT_MIME_TYPES)[number];
  size: number;
  path?: string;
};

function messageOf(error: unknown): string {
  if (typeof error === "object" && error && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return String(error ?? "");
}

function friendlyError(error: unknown): string {
  const message = messageOf(error);
  if (message.includes("comment_body_invalid")) {
    return "نظر باید بین ۱ تا ۴۰۰۰ نویسه باشد.";
  }
  if (message.includes("comment_mentions_too_many")) {
    return "حداکثر ۲۰ همکار را می‌توانید از طریق نظر مطلع کنید.";
  }
  if (message.includes("comment_mention_not_allowed")) {
    return "فقط اعضای این پروژه را می‌توانید منشن کنید.";
  }
  if (message.includes("attachment_name_invalid")) {
    return "نام فایل معتبر نیست.";
  }
  if (message.includes("attachment_size_invalid")) {
    return "حجم فایل باید حداکثر ۵ مگابایت باشد.";
  }
  if (message.includes("attachment_type_invalid")) {
    return "نوع فایل پشتیبانی نمی‌شود.";
  }
  if (message.includes("attachment_path_invalid")) {
    return "مسیر فایل معتبر نیست.";
  }
  if (message.includes("task_attachments_too_many")) {
    return "برای هر کار حداکثر ۲۰ پیوست می‌توانید ثبت کنید.";
  }
  if (message.includes("not_allowed") || message.includes("42501")) {
    return "دسترسی لازم برای این تغییر را ندارید.";
  }
  if (message.includes("row-level security")) {
    return "دسترسی لازم برای این تغییر را ندارید.";
  }
  return "انجام عملیات ممکن نشد. دوباره تلاش کنید.";
}

function parseUploadInput(input: unknown): UploadInput | { error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "اطلاعات فایل معتبر نیست." };
  }

  const record = input as Record<string, unknown>;
  const taskId = typeof record.taskId === "string" ? record.taskId : "";
  const name =
    typeof record.name === "string"
      ? record.name.trim().replace(/[\u0000-\u001f\u007f]/g, "")
      : "";
  const mime = typeof record.mime === "string" ? record.mime : "";
  const size = Number(record.size);
  const path = typeof record.path === "string" ? record.path : undefined;

  if (!UUID.test(taskId)) {
    return { error: "شناسه کار معتبر نیست." };
  }
  if (!name || name.length > 180) {
    return { error: "نام فایل معتبر نیست." };
  }
  if (
    !PROJECT_TASK_ATTACHMENT_MIME_TYPES.includes(
      mime as (typeof PROJECT_TASK_ATTACHMENT_MIME_TYPES)[number],
    )
  ) {
    return { error: "نوع فایل پشتیبانی نمی‌شود." };
  }
  if (
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > MAX_PROJECT_TASK_ATTACHMENT_BYTES
  ) {
    return { error: "حجم فایل باید حداکثر ۵ مگابایت باشد." };
  }

  return {
    taskId,
    name,
    mime: mime as UploadInput["mime"],
    size,
    path,
  };
}

function ownsUploadPath(
  path: string,
  organizationId: string,
  taskId: string,
  userId: string,
  mime: UploadInput["mime"],
): boolean {
  const prefix = `${organizationId}/${taskId}/${userId}/`;
  const extension = MIME_EXTENSIONS[mime];
  const fileKey = path.startsWith(prefix) ? path.slice(prefix.length) : "";

  return new RegExp(
    `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.${extension}$`,
    "i",
  ).test(fileKey);
}

async function removeStoredObject(path: string): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { error } = await admin.storage
      .from(PROJECT_TASK_ATTACHMENT_BUCKET)
      .remove([path]);

    if (error) {
      console.error("removeProjectTaskUpload failed", error);
      return false;
    }
    return true;
  } catch (error) {
    console.error("removeProjectTaskUpload failed", error);
    return false;
  }
}

async function requireProjectAccess() {
  const access = await getMyAccess();
  if (!access.hasAccess("projects.view")) {
    return { error: "دسترسی بخش پروژه‌ها را ندارید." } as const;
  }
  return { access } as const;
}

export async function addProjectTaskComment(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectAccess();
  if ("error" in context && context.error) {
    return { error: context.error };
  }

  const taskId = String(formData.get("task_id") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!UUID.test(taskId)) {
    return { error: "شناسه کار معتبر نیست." };
  }
  if (!body || body.length > 4000) {
    return { error: "نظر باید بین ۱ تا ۴۰۰۰ نویسه باشد." };
  }

  const rawMentionIds = formData.getAll("mentioned_user_ids");
  if (rawMentionIds.length > 20) {
    return { error: "حداکثر ۲۰ همکار را می‌توانید از طریق نظر مطلع کنید." };
  }

  const mentionIds: string[] = [];
  for (const value of rawMentionIds) {
    if (typeof value !== "string" || !UUID.test(value)) {
      return { error: "انتخاب همکاران معتبر نیست." };
    }
    mentionIds.push(value);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_project_task_comment", {
    p_task_id: taskId,
    p_body: body,
    p_mentioned_user_ids: [...new Set(mentionIds)],
  });

  if (error) {
    console.error("addProjectTaskComment failed", error);
    return {
      error: isMissingRelation(error)
        ? "برای گفتگو، پیوست و تاریخچه پروژه، مهاجرت همکاری پروژه‌ها را اعمال کنید."
        : friendlyError(error),
    };
  }

  await revalidateOrg();
  return {
    ok:
      mentionIds.length > 0
        ? "نظر ثبت شد و همکاران انتخاب‌شده مطلع شدند."
        : "نظر ثبت شد.",
  };
}

export async function createProjectTaskAttachmentUploadTarget(
  input: unknown,
): Promise<UploadTarget> {
  const context = await requireProjectAccess();
  if ("error" in context && context.error) {
    return { error: context.error };
  }

  const parsed = parseUploadInput(input);
  if ("error" in parsed) return parsed;

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    return { error: "سازمان فعال مشخص نیست." };
  }

  const supabase = await createClient();
  const { data: task, error: taskError } = await supabase
    .from("project_tasks")
    .select("id")
    .eq("id", parsed.taskId)
    .maybeSingle();

  if (taskError) {
    console.error("createProjectTaskAttachmentUploadTarget task lookup failed", taskError);
    return {
      error: isMissingRelation(taskError)
        ? "جدول کارها هنوز ساخته نشده است."
        : "بررسی دسترسی به کار ممکن نشد.",
    };
  }
  if (!task) {
    return { error: "کار پیدا نشد یا اجازه دسترسی ندارید." };
  }

  try {
    const admin = createAdminClient();
    const path = `${organizationId}/${task.id}/${context.access.userId}/${randomUUID()}.${MIME_EXTENSIONS[parsed.mime]}`;
    const { data, error } = await admin.storage
      .from(PROJECT_TASK_ATTACHMENT_BUCKET)
      .createSignedUploadUrl(path);

    if (error || !data) {
      console.error("createProjectTaskAttachmentUploadTarget failed", error);
      return {
        error: "بارگذاری فایل فعال نیست. مهاجرت همکاری پروژه‌ها را اعمال کنید.",
      };
    }

    return { path: data.path, token: data.token };
  } catch (error) {
    console.error("createProjectTaskAttachmentUploadTarget failed", error);
    return {
      error: "بارگذاری فایل فعال نیست. تنظیمات Supabase Storage را بررسی کنید.",
    };
  }
}

export async function registerProjectTaskAttachment(
  input: unknown,
): Promise<AdminFormState> {
  const context = await requireProjectAccess();
  if ("error" in context) return context;

  const parsed = parseUploadInput(input);
  if ("error" in parsed) return parsed;
  if (!parsed.path) {
    return { error: "مسیر فایل معتبر نیست." };
  }

  const organizationId = await currentOrganizationId();
  if (
    !organizationId ||
    !ownsUploadPath(
      parsed.path,
      organizationId,
      parsed.taskId,
      context.access.userId,
      parsed.mime,
    )
  ) {
    return { error: "مسیر فایل معتبر نیست." };
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("registerProjectTaskAttachment storage client failed", error);
    return { error: "تنظیمات ذخیره‌سازی فایل در دسترس نیست." };
  }

  const { data: fileInfo, error: infoError } = await admin.storage
    .from(PROJECT_TASK_ATTACHMENT_BUCKET)
    .info(parsed.path);
  if (infoError || !fileInfo) {
    console.error("registerProjectTaskAttachment info failed", infoError);
    return { error: "فایل بارگذاری‌شده پیدا نشد. دوباره تلاش کنید." };
  }

  if (fileInfo.size !== parsed.size || fileInfo.contentType !== parsed.mime) {
    await removeStoredObject(parsed.path);
    return { error: "مشخصات فایل بارگذاری‌شده معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_project_task_attachment", {
    p_task_id: parsed.taskId,
    p_storage_path: parsed.path,
    p_file_name: parsed.name,
    p_mime_type: parsed.mime,
    p_size_bytes: parsed.size,
  });

  if (error) {
    console.error("registerProjectTaskAttachment failed", error);
    await removeStoredObject(parsed.path);
    return {
      error: isMissingRelation(error)
        ? "برای ثبت پیوست، مهاجرت همکاری پروژه‌ها را اعمال کنید."
        : friendlyError(error),
    };
  }

  await revalidateOrg();
  return { ok: "پیوست اضافه شد." };
}

export async function deleteProjectTaskAttachment(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectAccess();
  if ("error" in context) return context;

  const attachmentId = String(formData.get("attachment_id") ?? "").trim();
  if (!UUID.test(attachmentId)) {
    return { error: "شناسه پیوست معتبر نیست." };
  }

  const supabase = await createClient();
  const { data: path, error } = await supabase.rpc(
    "delete_project_task_attachment",
    { p_attachment_id: attachmentId },
  );
  if (error || !path) {
    console.error("deleteProjectTaskAttachment failed", error);
    return {
      error: isMissingRelation(error)
        ? "برای مدیریت پیوست‌ها، مهاجرت همکاری پروژه‌ها را اعمال کنید."
        : friendlyError(error),
    };
  }

  if (!(await removeStoredObject(path))) {
    await revalidateOrg();
    return {
      error: "پیوست از کار حذف شد، اما پاک‌سازی فایل کامل نشد. با مدیر سامانه تماس بگیرید.",
    };
  }

  await revalidateOrg();
  return { ok: "پیوست حذف شد." };
}

export async function markProjectTaskMentionsRead(): Promise<AdminFormState> {
  const context = await requireProjectAccess();
  if ("error" in context) return context;

  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "mark_project_task_comment_mentions_read",
  );
  if (error) {
    console.error("markProjectTaskMentionsRead failed", error);
    return {
      error: isMissingRelation(error)
        ? "برای اعلان‌های منشن، مهاجرت همکاری پروژه‌ها را اعمال کنید."
        : friendlyError(error),
    };
  }

  await revalidateOrg();
  return { ok: "اعلان‌های منشن خوانده‌شده علامت خوردند." };
}

export async function markProjectTaskActivityRead(
  taskId: string,
): Promise<AdminFormState> {
  const context = await requireProjectAccess();
  if ("error" in context && context.error) {
    return { error: context.error };
  }
  if (!UUID.test(taskId)) {
    return { error: "شناسه کار معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_project_task_activity_read", {
    p_task_id: taskId,
  });
  if (error) {
    console.error("markProjectTaskActivityRead failed", error);
    return {
      error: isMissingRelation(error)
        ? "برای اعلان فعالیت کارها، مهاجرت گزارش فعالیت پروژه‌ها را اعمال کنید."
        : friendlyError(error),
    };
  }

  await revalidateOrg();
  return { ok: "فعالیت کار خوانده‌شده علامت خورد." };
}
