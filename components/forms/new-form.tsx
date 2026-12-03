"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  FileTextIcon,
  ImageIcon,
  Loader2Icon,
  PaperclipIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UploadCloudIcon,
} from "lucide-react";

import { ShamsiDatePicker } from "@/components/shared/shamsi-date-picker";
import { SignatureField } from "@/components/forms/signature-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createFormUploadTarget,
  submitFormRequest,
} from "@/lib/forms/actions";
import {
  FORM_ATTACHMENT_BUCKET,
  FORM_ATTACHMENT_MIME_TYPES,
  MAX_FORM_FILES,
  MAX_FORM_FILE_BYTES,
} from "@/lib/forms/templates";
import {
  FORM_TARGET_ROLES,
  FORM_TARGET_ROLE_DESCRIPTIONS,
  FORM_TARGET_ROLE_LABELS,
  type FormComposer,
  type FormFieldDef,
  type FormTemplate,
  type FormTargetRole,
} from "@/lib/forms/types";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type PendingFile = {
  id: string;
  file: File;
  status: "idle" | "uploading" | "done" | "error";
  path?: string;
  error?: string;
};

type AttachmentPayload = {
  path: string;
  name: string;
  mime: string;
  size: number;
};

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const textareaClass =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm leading-6 outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
}

function templateIcon(slug: string) {
  if (slug === "leave-request") return "🌴";
  if (slug === "purchase-request") return "🛒";
  if (slug === "mission-request") return "✈️";
  return "📝";
}

function FieldInput({
  field,
  value,
  todayIso,
  onChange,
}: {
  field: FormFieldDef;
  value: string | boolean | undefined;
  todayIso: string;
  onChange: (value: string | boolean) => void;
}) {
  const id = `field-${field.key}`;
  const label = (
    <label
      htmlFor={id}
      className="flex items-center gap-1 text-xs font-medium text-foreground"
    >
      {field.label}
      {field.required ? <span className="text-destructive">*</span> : null}
    </label>
  );

  if (field.type === "textarea") {
    return (
      <div className="space-y-1.5">
        {label}
        <textarea
          id={id}
          rows={3}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          maxLength={field.maxLength ?? 4000}
          className={textareaClass}
        />
        {field.help ? (
          <p className="text-[11px] text-muted-foreground">{field.help}</p>
        ) : null}
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div className="space-y-1.5">
        {label}
        <select
          id={id}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className={selectClass}
        >
          <option value="">انتخاب کنید…</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {field.help ? (
          <p className="text-[11px] text-muted-foreground">{field.help}</p>
        ) : null}
      </div>
    );
  }

  if (field.type === "date") {
    return (
      <div className="space-y-1.5">
        {label}
        <ShamsiDatePicker
          name={id}
          label=""
          defaultIso={
            typeof value === "string" && value ? value : todayIso
          }
          allowEmpty={!field.required}
          onValueChange={(iso) => onChange(iso)}
        />
        {field.help ? (
          <p className="text-[11px] text-muted-foreground">{field.help}</p>
        ) : null}
      </div>
    );
  }

  if (field.type === "checkbox") {
    return (
      <label className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs">
        <input
          id={id}
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          <span className="font-medium">{field.label}</span>
          {field.help ? (
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              {field.help}
            </span>
          ) : null}
        </span>
      </label>
    );
  }

  return (
    <div className="space-y-1.5">
      {label}
      <Input
        id={id}
        type={field.type === "number" ? "number" : "text"}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder}
        maxLength={field.type === "text" ? (field.maxLength ?? 500) : undefined}
        className="h-9"
      />
      {field.help ? (
        <p className="text-[11px] text-muted-foreground">{field.help}</p>
      ) : null}
    </div>
  );
}

export function NewForm({
  composer,
  orgSlug,
}: {
  composer: FormComposer;
  orgSlug: string;
}) {
  const [selectedSlug, setSelectedSlug] = useState(
    () => composer.templates[0]?.slug ?? "",
  );
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [targetRole, setTargetRole] = useState<FormTargetRole>("ceo");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const objectUrls = useRef<string[]>([]);

  const selected: FormTemplate | undefined =
    composer.templates.find((template) => template.slug === selectedSlug) ??
    composer.templates[0];

  useEffect(() => {
    return () => {
      for (const url of objectUrls.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  function pickTemplate(template: FormTemplate) {
    setSelectedSlug(template.slug);
    setValues({});
    setError(null);
  }

  function setValue(key: string, value: string | boolean) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError(null);

    const next: PendingFile[] = [];
    for (const file of Array.from(list)) {
      if (files.length + next.length >= MAX_FORM_FILES) {
        setError(`حداکثر ${MAX_FORM_FILES} پیوست مجاز است.`);
        break;
      }
      if (file.size > MAX_FORM_FILE_BYTES) {
        setError(`حجم «${file.name}» بیشتر از ۵ مگابایت است.`);
        continue;
      }
      if (
        !FORM_ATTACHMENT_MIME_TYPES.includes(
          file.type as (typeof FORM_ATTACHMENT_MIME_TYPES)[number],
        )
      ) {
        setError(`نوع فایل «${file.name}» پشتیبانی نمی‌شود.`);
        continue;
      }

      let id = `file-${crypto.randomUUID()}`;
      if (file.type.startsWith("image/")) {
        id = URL.createObjectURL(file);
        objectUrls.current.push(id);
      }

      next.push({ id, file, status: "idle" });
    }

    setFiles((current) => [...current, ...next]);
  }

  function removeFile(id: string) {
    setFiles((current) => {
      const item = current.find((entry) => entry.id === id);
      if (item?.file.type.startsWith("image/")) {
        URL.revokeObjectURL(item.id);
        objectUrls.current = objectUrls.current.filter((url) => url !== id);
      }
      return current.filter((entry) => entry.id !== id);
    });
  }

  function updateFile(id: string, patch: Partial<PendingFile>) {
    setFiles((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    );
  }

  async function uploadFiles(): Promise<AttachmentPayload[]> {
    const uploaded: AttachmentPayload[] = [];
    const supabase = createClient();

    for (const item of files) {
      if (item.status === "done" && item.path) {
        uploaded.push({
          path: item.path,
          name: item.file.name,
          mime: item.file.type,
          size: item.file.size,
        });
        continue;
      }

      updateFile(item.id, { status: "uploading", error: undefined });
      const target = await createFormUploadTarget({
        name: item.file.name,
        mime: item.file.type,
        size: item.file.size,
      });

      if ("error" in target) {
        updateFile(item.id, { status: "error", error: target.error });
        throw new Error(target.error);
      }

      const { error: uploadError } = await supabase.storage
        .from(FORM_ATTACHMENT_BUCKET)
        .uploadToSignedUrl(target.path, target.token, item.file, {
          contentType: item.file.type,
        });

      if (uploadError) {
        updateFile(item.id, {
          status: "error",
          error: "بارگذاری انجام نشد.",
        });
        throw new Error(`بارگذاری «${item.file.name}» انجام نشد.`);
      }

      updateFile(item.id, { status: "done", path: target.path });
      uploaded.push({
        path: target.path,
        name: item.file.name,
        mime: item.file.type,
        size: item.file.size,
      });
    }

    return uploaded;
  }

  function validateRequired(): string | null {
    if (!selected) return "نوع فرم انتخاب نشده است.";
    for (const field of selected.fields) {
      if (!field.required) continue;
      const value = values[field.key];
      if (
        value === undefined ||
        value === "" ||
        (field.type === "checkbox" && value !== true)
      ) {
        return `«${field.label}» را تکمیل کنید.`;
      }
    }
    return null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // `currentTarget` is only valid during the handler; capture the element
    // before awaiting the uploads.
    const form = event.currentTarget;
    if (pending || !selected) return;

    setError(null);
    const missing = validateRequired();
    if (missing) {
      setError(missing);
      return;
    }

    setPending(true);
    try {
      const attachments = await uploadFiles();
      const formData = new FormData(form);
      formData.set("form_slug", selected.slug);
      formData.set("payload", JSON.stringify(values));
      formData.set(
        "attachments",
        JSON.stringify(
          attachments.map((attachment) => ({
            path: attachment.path,
            name: attachment.name,
            mime: attachment.mime,
            size: attachment.size,
          })),
        ),
      );

      const result = await submitFormRequest(undefined, formData);
      if (result?.error) {
        setError(result.error);
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "ثبت درخواست انجام نشد.",
      );
    } finally {
      setPending(false);
    }
  }

  if (!composer.available) {
    return (
      <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center">
        <FileTextIcon className="mx-auto size-8 text-muted-foreground" />
        <h1 className="mt-3 text-base font-semibold">
          بخش فرم‌ها هنوز راه‌اندازی نشده است
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          مهاجرت <code>20261203120000_forms_workflow.sql</code> را اعمال کنید.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={`/${orgSlug}/forms`}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowRightIcon className="size-3.5" />
            بازگشت به فرم‌ها
          </Link>
          <h1 className="mt-2 text-xl font-bold tracking-tight">
            ثبت درخواست جدید
          </h1>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            فرم را انتخاب و تکمیل کنید؛ پس از ثبت، درخواست برای تأیید مدیر تیم
            شما ارسال می‌شود و سپس به مقصد انتخاب‌شده می‌رسد.
          </p>
        </div>
        <span className="rounded-full border bg-card px-3 py-1 text-[11px] text-muted-foreground">
          {composer.requesterName}
          {composer.departmentName ? ` · ${composer.departmentName}` : ""}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="text-sm font-semibold">۱. نوع درخواست</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {composer.templates.map((template) => {
                const active = template.slug === selected?.slug;
                return (
                  <button
                    key={template.slug}
                    type="button"
                    onClick={() => pickTemplate(template)}
                    className={cn(
                      "rounded-xl border p-3 text-right transition-all",
                      active
                        ? "border-primary/60 bg-primary/5 ring-2 ring-primary/15"
                        : "bg-background hover:border-primary/40 hover:bg-muted/30",
                    )}
                  >
                    <span className="text-xl">{templateIcon(template.slug)}</span>
                    <span className="mt-2 block text-xs font-semibold">
                      {template.title}
                    </span>
                    <span className="mt-1 block text-[10px] leading-4 text-muted-foreground">
                      {template.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {selected ? (
            <section className="space-y-4 rounded-2xl border bg-card p-4">
              <h2 className="text-sm font-semibold">۲. اطلاعات درخواست</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="subject"
                    className="text-xs font-medium"
                  >
                    موضوع درخواست <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="subject"
                    name="subject"
                    required
                    maxLength={160}
                    placeholder="مثلاً درخواست مرخصی استحقاقی برای سفر خانوادگی"
                    className="h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="target_role"
                    className="text-xs font-medium"
                  >
                    مقصد نهایی <span className="text-destructive">*</span>
                  </label>
                  <select
                    id="target_role"
                    name="target_role"
                    value={targetRole}
                    onChange={(event) =>
                      setTargetRole(event.target.value as FormTargetRole)
                    }
                    className={selectClass}
                  >
                    {FORM_TARGET_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {FORM_TARGET_ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] leading-5 text-muted-foreground">
                    {FORM_TARGET_ROLE_DESCRIPTIONS[targetRole]}
                  </p>
                </div>

                <div className="rounded-xl border border-dashed bg-muted/20 p-3 text-[11px] leading-5 text-muted-foreground">
                  مدیر تیم شما ابتدا درخواست را بررسی می‌کند و می‌تواند مقصد
                  نهایی را تغییر دهد.
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {selected.fields.map((field) => (
                  <div
                    key={field.key}
                    className={cn(
                      field.type === "textarea" || field.type === "checkbox"
                        ? "sm:col-span-2"
                        : "",
                    )}
                  >
                    <FieldInput
                      key={`${selected.slug}-${field.key}`}
                      field={field}
                      value={values[field.key]}
                      todayIso={composer.todayIso}
                      onChange={(value) => setValue(field.key, value)}
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="space-y-3 rounded-2xl border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <PaperclipIcon className="size-4 text-muted-foreground" />
                ۳. پیوست‌ها
              </h2>
              <span className="text-[11px] text-muted-foreground">
                حداکثر {MAX_FORM_FILES} فایل · هر فایل تا ۵ مگابایت
              </span>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border/80 bg-muted/10 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-primary/5">
              <UploadCloudIcon className="size-6 text-muted-foreground" />
              <span className="text-xs font-medium">
                تصویر یا فایل را اینجا رها کنید
              </span>
              <span className="text-[10px] text-muted-foreground">
                PNG، JPG، PDF، Word، Excel، ZIP — تصاویر همراه نسخه چاپی چاپ
                می‌شوند.
              </span>
              <input
                type="file"
                multiple
                className="hidden"
                accept={FORM_ATTACHMENT_MIME_TYPES.join(",")}
                onChange={(event) => {
                  addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
            </label>

            {files.length > 0 ? (
              <ul className="space-y-2">
                {files.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border bg-background p-2"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                      {item.file.type.startsWith("image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.id}
                          alt={item.file.name}
                          className="size-full object-cover"
                        />
                      ) : (
                        <FileTextIcon className="size-4 text-muted-foreground" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium">
                        {item.file.name}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        {formatBytes(item.file.size)}
                        {item.status === "uploading" ? (
                          <span className="inline-flex items-center gap-1 text-sky-600">
                            <Loader2Icon className="size-3 animate-spin" />
                            در حال بارگذاری
                          </span>
                        ) : null}
                        {item.status === "done" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600">
                            <CheckCircle2Icon className="size-3" />
                            بارگذاری شد
                          </span>
                        ) : null}
                        {item.status === "error" ? (
                          <span className="text-rose-600">
                            {item.error ?? "خطا در بارگذاری"}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFile(item.id)}
                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`حذف ${item.file.name}`}
                    >
                      <Trash2Icon className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="text-sm font-semibold">۴. امضا</h2>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              با ثبت امضا تأیید می‌کنید اطلاعات فرم را کامل و درست وارد کرده‌اید.
            </p>
            <SignatureField
              className="mt-3"
              nameField="requester_signature_name"
              dataField="requester_signature_data"
              defaultName={composer.requesterName}
              label="امضای درخواست‌دهنده"
            />
          </section>

          {error ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link
              href={`/${orgSlug}/forms`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              انصراف
            </Link>
            <Button type="submit" disabled={pending} className="gap-1.5">
              {pending ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2Icon className="size-3.5" />
              )}
              {pending ? "در حال ثبت…" : "ثبت درخواست"}
            </Button>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border bg-card p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <ShieldCheckIcon className="size-4 text-primary" />
              مسیر تأیید
            </h2>
            <ol className="mt-3 space-y-3">
              {[
                {
                  title: "ثبت توسط شما",
                  body: "فرم با امضا و پیوست‌ها ثبت می‌شود.",
                  active: true,
                },
                {
                  title: "تأیید مدیر تیم",
                  body: "مدیر تیم می‌تواند تأیید کند، رد کند یا مقصد را تغییر دهد.",
                },
                {
                  title: "بررسی و تصمیم نهایی",
                  body: `فرد دارای نقش «${FORM_TARGET_ROLE_LABELS[targetRole]}» تصمیم نهایی را ثبت می‌کند.`,
                },
              ].map((step, index) => (
                <li key={step.title} className="flex gap-2.5">
                  <span
                    className={cn(
                      "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                      step.active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span>
                    <span className="block text-xs font-medium">
                      {step.title}
                    </span>
                    <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground">
                      {step.body}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-dashed bg-muted/20 p-4 text-[11px] leading-6 text-muted-foreground">
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <ImageIcon className="size-3.5" />
              نسخه چاپی
            </p>
            <p className="mt-1">
              پس از ثبت می‌توانید فرم را روی کاغذ A4 چاپ کنید یا به PDF ذخیره
              کنید؛ امضاها، پاسخ‌ها و تصاویر پیوست در همان برگه می‌آیند.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
