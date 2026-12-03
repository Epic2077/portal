/** Client-safe types shared by the forms UI, loaders and server actions. */

export const FORM_FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "date",
  "select",
  "checkbox",
] as const;

export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export type FormFieldDef = {
  key: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  maxLength?: number;
  help?: string;
};

export type FormTemplate = {
  /** Database id for custom templates; null for built-ins. */
  id: string | null;
  slug: string;
  title: string;
  description: string;
  fields: FormFieldDef[];
  builtin: boolean;
  isActive: boolean;
  sortOrder: number;
};

export const FORM_STATUSES = [
  "pending_manager",
  "pending_review",
  "approved",
  "rejected",
  "cancelled",
] as const;

export type FormStatus = (typeof FORM_STATUSES)[number];

export const FORM_STATUS_LABELS: Record<FormStatus, string> = {
  pending_manager: "در انتظار تأیید مدیر تیم",
  pending_review: "در انتظار بررسی نهایی",
  approved: "تأیید شده",
  rejected: "رد شده",
  cancelled: "لغو شده",
};

/** Tailwind classes for the status pill. */
export const FORM_STATUS_TONES: Record<FormStatus, string> = {
  pending_manager:
    "border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300",
  pending_review:
    "border-sky-300/60 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-300",
  approved:
    "border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300",
  rejected:
    "border-rose-300/60 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-300",
  cancelled: "border-border bg-muted text-muted-foreground",
};

export const FORM_TARGET_ROLES = ["manager", "ceo", "admin", "owner"] as const;
export type FormTargetRole = (typeof FORM_TARGET_ROLES)[number];

export const FORM_TARGET_ROLE_LABELS: Record<FormTargetRole, string> = {
  manager: "مدیر تیم",
  ceo: "مدیرعامل",
  admin: "مدیر سیستم",
  owner: "مالک سازمان",
};

export const FORM_TARGET_ROLE_DESCRIPTIONS: Record<FormTargetRole, string> = {
  manager: "تصمیم نهایی با مدیر تیم شماست.",
  ceo: "درخواست پس از تأیید مدیر، برای مدیرعامل ارسال می‌شود.",
  admin: "درخواست پس از تأیید مدیر، به مدیر سیستم می‌رسد.",
  owner: "درخواست پس از تأیید مدیر، برای مالک سازمان ارسال می‌شود.",
};

export function isFormStatus(value: unknown): value is FormStatus {
  return FORM_STATUSES.includes(value as FormStatus);
}

export function toFormStatus(value: unknown): FormStatus {
  return isFormStatus(value) ? value : "pending_manager";
}

export function isFormTargetRole(value: unknown): value is FormTargetRole {
  return FORM_TARGET_ROLES.includes(value as FormTargetRole);
}

export function toFormTargetRole(value: unknown): FormTargetRole {
  return isFormTargetRole(value) ? value : "ceo";
}

export function isFormFieldType(value: unknown): value is FormFieldType {
  return FORM_FIELD_TYPES.includes(value as FormFieldType);
}

export type FormSubmissionSummary = {
  id: string;
  formSlug: string;
  formTitle: string;
  subject: string;
  status: FormStatus;
  targetRole: FormTargetRole;
  requesterId: string;
  requesterName: string;
  requesterDepartmentName: string | null;
  managerId: string | null;
  managerName: string | null;
  reviewerName: string | null;
  createdAt: string;
  updatedAt: string;
  managerDecidedAt: string | null;
  reviewedAt: string | null;
};

export type FormAttachmentItem = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** Short-lived signed URL; null when the bucket is not configured yet. */
  url: string | null;
};

export type FormTimelineItem = {
  id: string;
  action:
    | "submitted"
    | "manager_approved"
    | "manager_rejected"
    | "approved"
    | "rejected"
    | "cancelled";
  actorName: string | null;
  note: string | null;
  createdAt: string;
};

export const FORM_EVENT_LABELS: Record<FormTimelineItem["action"], string> = {
  submitted: "ثبت درخواست",
  manager_approved: "تأیید مدیر تیم و ارجاع",
  manager_rejected: "رد توسط مدیر تیم",
  approved: "تأیید نهایی",
  rejected: "رد نهایی",
  cancelled: "لغو توسط درخواست‌دهنده",
};

export type FormSubmissionDetail = FormSubmissionSummary & {
  fields: FormFieldDef[];
  data: Record<string, unknown>;
  requesterSignatureName: string | null;
  requesterSignatureData: string | null;
  managerNote: string | null;
  managerSignatureName: string | null;
  managerSignatureData: string | null;
  reviewerNote: string | null;
  reviewerSignatureName: string | null;
  reviewerSignatureData: string | null;
  files: FormAttachmentItem[];
  events: FormTimelineItem[];
  canCancel: boolean;
  canApproveManager: boolean;
  canReview: boolean;
  canManage: boolean;
};

export type FormsOverview = {
  /** False until the forms migration has been applied. */
  available: boolean;
  canApprove: boolean;
  canReview: boolean;
  canManage: boolean;
  myForms: FormSubmissionSummary[];
  approvals: FormSubmissionSummary[];
  inbox: FormSubmissionSummary[];
  openCount: number;
};

export type FormComposer = {
  available: boolean;
  templates: FormTemplate[];
  requesterName: string;
  departmentName: string | null;
  todayIso: string;
};

/** Coerce the `fields` JSON column into trusted field definitions. */
export function normalizeFormFields(value: unknown): FormFieldDef[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const fields: FormFieldDef[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    const key = typeof record.key === "string" ? record.key.trim() : "";
    const label =
      typeof record.label === "string" ? record.label.trim() : "";
    const type = record.type;

    if (!key || !label || !isFormFieldType(type)) continue;

    const options = Array.isArray(record.options)
      ? record.options
          .filter((option): option is string => typeof option === "string")
          .map((option) => option.trim())
          .filter(Boolean)
          .slice(0, 30)
      : undefined;

    fields.push({
      key,
      label,
      type,
      required: record.required === true,
      options: type === "select" ? options : undefined,
      placeholder:
        typeof record.placeholder === "string"
          ? record.placeholder.slice(0, 200)
          : undefined,
      maxLength:
        typeof record.maxLength === "number" &&
        record.maxLength > 0 &&
        record.maxLength <= 5000
          ? Math.floor(record.maxLength)
          : undefined,
      help:
        typeof record.help === "string" ? record.help.slice(0, 300) : undefined,
    });
  }

  return fields;
}

/** Printable label for one answer. */
export function formatFormValue(
  field: FormFieldDef,
  value: unknown,
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (field.type === "checkbox") {
    return value === true || value === "true" ? "بله" : "خیر";
  }

  if (field.type === "number") {
    const numeric = Number(value);
    return Number.isFinite(numeric)
      ? numeric.toLocaleString("fa-IR")
      : String(value);
  }

  if (field.type === "date" && typeof value === "string") {
    const parsed = new Date(`${value}T00:00:00+03:30`);
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat("fa-IR", {
        dateStyle: "medium",
        timeZone: "Asia/Tehran",
      }).format(parsed);
    }
  }

  return String(value);
}
