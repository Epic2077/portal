import "server-only";

import { redirect } from "next/navigation";

import { getTodayIsoDate } from "@/components/shared/persian-calendar";
import { roleRank } from "@/lib/auth/roles";
import {
  getMyAccess,
  requireFullCapability,
} from "@/lib/auth/permissions";
import type {
  FormAttachmentItem,
  FormComposer,
  FormFieldDef,
  FormStatus,
  FormSubmissionDetail,
  FormSubmissionSummary,
  FormTemplate,
  FormTimelineItem,
  FormsOverview,
} from "@/lib/forms/types";
import {
  BUILTIN_FORM_TEMPLATES,
  FORM_ATTACHMENT_BUCKET,
} from "@/lib/forms/templates";
import {
  normalizeFormFields,
  toFormStatus,
  toFormTargetRole,
} from "@/lib/forms/types";
import { isMissingRelation } from "@/lib/data/errors";
import { getCurrentProfile } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/lib/supabase/types";

type SubmissionRow =
  Database["public"]["Tables"]["form_submissions"]["Row"];
type FormTypeRow = Database["public"]["Tables"]["form_types"]["Row"];
type FileRow = Database["public"]["Tables"]["form_files"]["Row"];
type EventRow = Database["public"]["Tables"]["form_events"]["Row"];

const SUMMARY_COLUMNS = [
  "id",
  "form_slug",
  "form_title",
  "subject",
  "status",
  "target_role",
  "requester_id",
  "requester_name",
  "requester_department_name",
  "manager_id",
  "manager_name",
  "reviewer_name",
  "created_at",
  "updated_at",
  "manager_decided_at",
  "reviewed_at",
].join(", ");

function jsonObject(value: Json): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function toSummary(row: SubmissionRow): FormSubmissionSummary {
  return {
    id: row.id,
    formSlug: row.form_slug,
    formTitle: row.form_title,
    subject: row.subject,
    status: toFormStatus(row.status),
    targetRole: toFormTargetRole(row.target_role),
    requesterId: row.requester_id,
    requesterName: row.requester_name,
    requesterDepartmentName: row.requester_department_name,
    managerId: row.manager_id,
    managerName: row.manager_name,
    reviewerName: row.reviewer_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    managerDecidedAt: row.manager_decided_at,
    reviewedAt: row.reviewed_at,
  };
}

function toTemplate(row: FormTypeRow): FormTemplate {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description ?? "",
    fields: normalizeFormFields(row.fields),
    builtin: false,
    isActive: row.is_active,
    sortOrder: row.sort_order,
  };
}

function mergeTemplates(custom: FormTemplate[]): FormTemplate[] {
  const bySlug = new Map<string, FormTemplate>();
  for (const template of BUILTIN_FORM_TEMPLATES) {
    bySlug.set(template.slug, template);
  }
  for (const template of custom) {
    if (template.fields.length === 0) continue;
    bySlug.set(template.slug, template);
  }
  return [...bySlug.values()].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "fa"),
  );
}

async function signedUrls(
  paths: string[],
): Promise<Map<string, string | null>> {
  if (paths.length === 0) {
    return new Map();
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from(FORM_ATTACHMENT_BUCKET)
      .createSignedUrls(paths, 60 * 60);

    if (error) {
      return new Map(paths.map((path) => [path, null]));
    }

    return new Map(
      (data ?? []).map((entry) => [
        entry.path ?? "",
        entry.error ? null : entry.signedUrl,
      ]),
    );
  } catch {
    // The bucket/service role is not configured yet; render names without links.
    return new Map(paths.map((path) => [path, null]));
  }
}

/** `forms.manage` is a superset of `forms.view` for the module pages. */
async function requireFormsAccess() {
  const access = await getMyAccess();
  if (
    !access.hasAccess("forms.view") &&
    access.scopes["forms.manage"] !== "all"
  ) {
    redirect("/");
  }
  return access;
}

/** My forms plus the two queues the viewer may act on. */
export async function getFormsOverview(): Promise<FormsOverview> {
  const access = await requireFormsAccess();
  const supabase = await createClient();

  const canApprove = access.hasAccess("forms.approve");
  const canManage = access.scopes["forms.manage"] === "all";
  const canReview =
    access.hasAccess("forms.review") || access.hasAccess("forms.manage");

  const [mineResult, approvalsResult, inboxResult] = await Promise.all([
    supabase
      .from("form_submissions")
      .select(SUMMARY_COLUMNS)
      .eq("requester_id", access.userId)
      .order("created_at", { ascending: false })
      .limit(100),
    canApprove || canManage
      ? supabase
          .from("form_submissions")
          .select(SUMMARY_COLUMNS)
          .eq("status", "pending_manager")
          .neq("requester_id", access.userId)
          .order("created_at", { ascending: true })
          .limit(100)
      : Promise.resolve({ data: [] as SubmissionRow[], error: null }),
    canReview
      ? supabase
          .from("form_submissions")
          .select(SUMMARY_COLUMNS)
          .eq("status", "pending_review")
          .neq("requester_id", access.userId)
          .order("created_at", { ascending: true })
          .limit(100)
      : Promise.resolve({ data: [] as SubmissionRow[], error: null }),
  ]);

  const missing =
    isMissingRelation(mineResult.error) ||
    isMissingRelation(approvalsResult.error) ||
    isMissingRelation(inboxResult.error);

  if (missing) {
    return {
      available: false,
      canApprove,
      canReview,
      canManage,
      myForms: [],
      approvals: [],
      inbox: [],
      openCount: 0,
    };
  }

  const firstError =
    mineResult.error ?? approvalsResult.error ?? inboxResult.error;
  if (firstError) {
    throw new Error(`Failed to load forms: ${firstError.message}`);
  }

  const myForms = (mineResult.data as unknown as SubmissionRow[]).map(
    toSummary,
  );
  const inboxRows = (inboxResult.data as unknown as SubmissionRow[]).map(
    toSummary,
  );
  // A manager can still read forms they approved after the form moved to a
  // higher role; keep those out of their reviewer inbox.
  const inbox = canManage
    ? inboxRows
    : inboxRows.filter(
        (form) => roleRank(access.role) >= roleRank(form.targetRole),
      );
  const openStatuses: FormStatus[] = ["pending_manager", "pending_review"];

  return {
    available: true,
    canApprove,
    canReview,
    canManage,
    myForms,
    approvals: (approvalsResult.data as unknown as SubmissionRow[]).map(
      toSummary,
    ),
    inbox,
    openCount: myForms.filter((form) => openStatuses.includes(form.status))
      .length,
  };
}

/** Templates, requester identity and today's date for the composer. */
export async function getFormComposer(): Promise<FormComposer> {
  const access = await requireFormsAccess();
  const profile = await getCurrentProfile();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("form_types")
    .select(
      "id, slug, title, description, fields, is_active, sort_order",
    )
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (isMissingRelation(error)) {
    return {
      available: false,
      templates: [],
      requesterName: profile.full_name,
      departmentName: access.departmentName,
      todayIso: getTodayIsoDate(),
    };
  }

  if (error) {
    throw new Error(`Failed to load form templates: ${error.message}`);
  }

  return {
    available: true,
    templates: mergeTemplates((data as FormTypeRow[]).map(toTemplate)),
    requesterName: profile.full_name,
    departmentName: access.departmentName,
    todayIso: getTodayIsoDate(),
  };
}

/** A single submission the caller is allowed to see (RLS enforces it). */
export async function getFormSubmission(
  id: string,
): Promise<FormSubmissionDetail | null> {
  const access = await requireFormsAccess();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("form_submissions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (isMissingRelation(error)) {
    return null;
  }
  if (error) {
    throw new Error(`Failed to load form: ${error.message}`);
  }
  if (!data) {
    return null;
  }

  const row = data as SubmissionRow;

  const [filesResult, eventsResult] = await Promise.all([
    supabase
      .from("form_files")
      .select("id, storage_path, file_name, mime_type, size_bytes")
      .eq("submission_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("form_events")
      .select("id, action, actor_name, note, created_at")
      .eq("submission_id", id)
      .order("created_at", { ascending: true }),
  ]);

  const firstError = filesResult.error ?? eventsResult.error;
  if (firstError && !isMissingRelation(firstError)) {
    throw new Error(`Failed to load form details: ${firstError.message}`);
  }

  const fileRows = (filesResult.data ?? []) as Pick<
    FileRow,
    "id" | "storage_path" | "file_name" | "mime_type" | "size_bytes"
  >[];
  const urls = await signedUrls(fileRows.map((file) => file.storage_path));

  const files: FormAttachmentItem[] = fileRows.map((file) => ({
    id: file.id,
    fileName: file.file_name,
    mimeType: file.mime_type,
    sizeBytes: Number(file.size_bytes),
    url: urls.get(file.storage_path) ?? null,
  }));

  const events: FormTimelineItem[] = (eventsResult.data ?? []).map(
    (event) => {
      const typed = event as Pick<
        EventRow,
        "id" | "action" | "actor_name" | "note" | "created_at"
      >;
      return {
        id: typed.id,
        action: typed.action,
        actorName: typed.actor_name,
        note: typed.note,
        createdAt: typed.created_at,
      };
    },
  );

  const isRequester = row.requester_id === access.userId;
  const canManage = access.scopes["forms.manage"] === "all";
  const status = toFormStatus(row.status);
  const targetRole = toFormTargetRole(row.target_role);

  return {
    ...toSummary(row),
    fields: normalizeFormFields(row.form_fields),
    data: jsonObject(row.data),
    requesterSignatureName: row.requester_signature_name,
    requesterSignatureData: row.requester_signature_data,
    managerNote: row.manager_note,
    managerSignatureName: row.manager_signature_name,
    managerSignatureData: row.manager_signature_data,
    reviewerNote: row.reviewer_note,
    reviewerSignatureName: row.reviewer_signature_name,
    reviewerSignatureData: row.reviewer_signature_data,
    files,
    events,
    canCancel:
      isRequester &&
      (status === "pending_manager" || status === "pending_review"),
    canApproveManager:
      status === "pending_manager" &&
      !isRequester &&
      (row.manager_id === access.userId ||
        access.scopes["forms.approve"] === "all" ||
        canManage),
    canReview:
      status === "pending_review" &&
      !isRequester &&
      (canManage ||
        (roleRank(access.role) >= roleRank(targetRole) &&
          access.hasAccess("forms.review"))),
    canManage,
  };
}

export type AdminFormsData = {
  available: boolean;
  submissions: FormSubmissionSummary[];
  customTemplates: FormTemplate[];
  builtinTemplates: FormTemplate[];
};

/** Everything the admin forms area shows; requires full `forms.manage`. */
export async function getAdminForms(): Promise<AdminFormsData> {
  await requireFullCapability("forms.manage");
  const supabase = await createClient();

  const [submissionsResult, templatesResult] = await Promise.all([
    supabase
      .from("form_submissions")
      .select(SUMMARY_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("form_types")
      .select("id, slug, title, description, fields, is_active, sort_order")
      .order("sort_order", { ascending: true }),
  ]);

  if (
    isMissingRelation(submissionsResult.error) ||
    isMissingRelation(templatesResult.error)
  ) {
    return {
      available: false,
      submissions: [],
      customTemplates: [],
      builtinTemplates: BUILTIN_FORM_TEMPLATES,
    };
  }

  const firstError = submissionsResult.error ?? templatesResult.error;
  if (firstError) {
    throw new Error(`Failed to load admin forms: ${firstError.message}`);
  }

  return {
    available: true,
    submissions: (submissionsResult.data as unknown as SubmissionRow[]).map(
      toSummary,
    ),
    customTemplates: (templatesResult.data as FormTypeRow[]).map(toTemplate),
    builtinTemplates: BUILTIN_FORM_TEMPLATES,
  };
}

/** Templates for the composer, resolving custom rows over built-ins. */
export function templateFields(
  templates: FormTemplate[],
  slug: string,
): FormFieldDef[] | null {
  return templates.find((template) => template.slug === slug)?.fields ?? null;
}
