import Link from "next/link";
import {
  ArrowLeftIcon,
  FileTextIcon,
  LayersIcon,
  ListChecksIcon,
  PlusIcon,
  Settings2Icon,
} from "lucide-react";

import {
  deleteFormType,
  saveFormType,
} from "@/app/[org]/admin/forms/actions";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { FormStatusBadge } from "@/components/forms/form-status-badge";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { AdminFormsData } from "@/lib/data/forms";
import {
  FORM_TARGET_ROLE_LABELS,
  type FormTemplate,
} from "@/lib/forms/types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

function TemplateFieldsForm({
  template,
  submitLabel,
}: {
  template?: FormTemplate;
  submitLabel: string;
}) {
  return (
    <AdminForm
      action={saveFormType}
      submitLabel={submitLabel}
      className="space-y-2.5"
    >
      {template?.id ? (
        <input type="hidden" name="id" value={template.id} />
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-[11px] text-muted-foreground">
          <span>عنوان فرم</span>
          <Input
            name="title"
            defaultValue={template?.title ?? ""}
            maxLength={120}
            placeholder="مثلاً درخواست ماموریت"
            required
          />
        </label>
        <label className="space-y-1 text-[11px] text-muted-foreground">
          <span>شناسه لاتین (slug)</span>
          <Input
            name="slug"
            defaultValue={template?.slug ?? ""}
            maxLength={61}
            placeholder="mission-request"
            dir="ltr"
            required
          />
        </label>
      </div>

      <label className="space-y-1 text-[11px] text-muted-foreground">
        <span>توضیح کوتاه</span>
        <Input
          name="description"
          defaultValue={template?.description ?? ""}
          maxLength={2000}
          placeholder="این فرم برای چه درخواست‌هایی استفاده می‌شود؟"
        />
      </label>

      <div className="flex flex-wrap items-end gap-3">
        <label className="w-28 space-y-1 text-[11px] text-muted-foreground">
          <span>ترتیب نمایش</span>
          <Input
            name="sort_order"
            type="number"
            min={0}
            max={10000}
            defaultValue={template?.sortOrder ?? 100}
          />
        </label>
        <label className="flex h-8 items-center gap-2 text-[11px]">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={template?.isActive ?? true}
            className="size-4 accent-primary"
          />
          فعال باشد
        </label>
      </div>

      <label className="space-y-1 text-[11px] text-muted-foreground">
        <span>تعریف فیلدها (JSON)</span>
        <textarea
          name="fields"
          rows={10}
          dir="ltr"
          spellCheck={false}
          defaultValue={JSON.stringify(
            template?.fields ?? [
              {
                key: "details",
                label: "شرح درخواست",
                type: "textarea",
                required: true,
              },
              {
                key: "priority",
                label: "اولویت",
                type: "select",
                required: true,
                options: ["عادی", "فوری"],
              },
            ],
            null,
            2,
          )}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 font-mono text-[11px] leading-5 outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          required
        />
      </label>
      <p className="text-[10px] leading-5 text-muted-foreground">
        هر فیلد: <code>key</code> (لاتین و یکتا)، <code>label</code>،{" "}
        <code>type</code> (text / textarea / number / date / select / checkbox)،
        <code>required</code>، <code>options</code> برای انتخابی‌ها.
      </p>
    </AdminForm>
  );
}

export function AdminFormsView({
  data,
  orgSlug,
}: {
  data: AdminFormsData;
  orgSlug: string;
}) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-bold tracking-tight">
            <Settings2Icon className="size-4 text-muted-foreground" />
            مدیریت فرم‌ها
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs leading-6 text-muted-foreground">
            قالب‌های فرم سازمان را تعریف کنید و همه درخواست‌های ثبت‌شده را
            ببینید. قالب‌های پیش‌فرض داخل کد هستند و با تعریف یک قالب هم‌شناسه
            بازنویسی می‌شوند.
          </p>
        </div>
        <Link
          href={`/${orgSlug}/forms`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          بخش فرم‌ها
          <ArrowLeftIcon className="size-3.5" />
        </Link>
      </header>

      {!data.available ? (
        <div className="rounded-xl border border-dashed bg-muted/20 p-6 text-sm">
          <p className="font-medium">جدول‌های فرم هنوز ساخته نشده‌اند.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            مهاجرت <code>20261203120000_forms_workflow.sql</code> را اعمال کنید.
          </p>
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <LayersIcon className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">
                قالب‌های پیش‌فرض ({data.builtinTemplates.length})
              </h2>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {data.builtinTemplates.map((template) => (
                <div
                  key={template.slug}
                  className="rounded-xl border bg-muted/10 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {template.title}
                    </span>
                    <Badge
                      variant="outline"
                      className="h-auto px-1.5 py-0 text-[9px]"
                    >
                      پیش‌فرض
                    </Badge>
                  </div>
                  <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
                    {template.description}
                  </p>
                  <p
                    className="mt-2 font-mono text-[10px] text-muted-foreground"
                    dir="ltr"
                  >
                    {template.slug}
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {template.fields.length} فیلد
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <PlusIcon className="size-4 text-muted-foreground" />
                قالب سفارشی جدید
              </h2>
              <span className="text-[10px] text-muted-foreground">
                قالب‌های سفارشی در پایگاه داده ذخیره می‌شوند.
              </span>
            </div>
            <TemplateFieldsForm submitLabel="افزودن قالب" />
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <ListChecksIcon className="size-4 text-muted-foreground" />
              قالب‌های سفارشی ({data.customTemplates.length})
            </h2>

            {data.customTemplates.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-[11px] text-muted-foreground">
                هنوز قالب سفارشی ثبت نشده است؛ قالب‌های پیش‌فرض کافی هستند.
              </p>
            ) : (
              <div className="space-y-2">
                {data.customTemplates.map((template) => (
                  <article
                    key={template.id ?? template.slug}
                    className="rounded-xl border bg-card p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                          {template.title}
                          {!template.isActive ? (
                            <Badge
                              variant="outline"
                              className="h-auto px-1.5 py-0 text-[9px] text-muted-foreground"
                            >
                              غیرفعال
                            </Badge>
                          ) : null}
                        </h3>
                        <p
                          className="mt-1 font-mono text-[10px] text-muted-foreground"
                          dir="ltr"
                        >
                          {template.slug}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {template.description || "بدون توضیح"} ·{" "}
                          {template.fields.length} فیلد
                        </p>
                      </div>

                      {template.id ? (
                        <AdminForm
                          action={deleteFormType}
                          hideSubmit
                          className="inline-flex"
                        >
                          <input type="hidden" name="id" value={template.id} />
                          <ConfirmSubmit
                            message={`قالب «${template.title}» حذف شود؟ فرم‌های ثبت‌شده دست‌نخورده می‌مانند.`}
                          >
                            حذف قالب
                          </ConfirmSubmit>
                        </AdminForm>
                      ) : null}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {template.fields.slice(0, 8).map((field) => (
                        <span
                          key={field.key}
                          className="rounded-full bg-muted px-2 py-0.5 text-[9px] text-muted-foreground"
                        >
                          {field.label} · {field.type}
                        </span>
                      ))}
                    </div>

                    <details className="mt-3 rounded-lg border bg-muted/10 p-3">
                      <summary className="cursor-pointer text-[11px] font-medium text-muted-foreground">
                        ویرایش قالب
                      </summary>
                      <div className="mt-3">
                        <TemplateFieldsForm
                          template={template}
                          submitLabel="ذخیره تغییرات"
                        />
                      </div>
                    </details>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <FileTextIcon className="size-4 text-muted-foreground" />
                همه درخواست‌ها ({data.submissions.length})
              </h2>
              <span className="text-[10px] text-muted-foreground">
                آخرین ۲۰۰ درخواست سازمان
              </span>
            </div>

            {data.submissions.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-[11px] text-muted-foreground">
                هنوز درخواستی ثبت نشده است.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border bg-card">
                <div className="hidden grid-cols-[minmax(0,1fr)_9rem_8rem_7rem_9rem] gap-2 border-b bg-muted/30 px-3 py-2 text-[10px] font-medium text-muted-foreground md:grid">
                  <span>موضوع و درخواست‌دهنده</span>
                  <span>نوع فرم</span>
                  <span>مقصد</span>
                  <span>تاریخ</span>
                  <span>وضعیت</span>
                </div>
                <ul className="divide-y">
                  {data.submissions.map((submission) => (
                    <li key={submission.id}>
                      <Link
                        href={`/${orgSlug}/forms/${submission.id}`}
                        className={cn(
                          "grid gap-1 px-3 py-2.5 transition-colors hover:bg-muted/20",
                          "md:grid-cols-[minmax(0,1fr)_9rem_8rem_7rem_9rem] md:items-center md:gap-2",
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium">
                            {submission.subject}
                          </span>
                          <span className="block truncate text-[10px] text-muted-foreground">
                            {submission.requesterName}
                            {submission.requesterDepartmentName
                              ? ` · ${submission.requesterDepartmentName}`
                              : ""}
                          </span>
                        </span>
                        <span className="truncate text-[10px] text-muted-foreground">
                          {submission.formTitle}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {FORM_TARGET_ROLE_LABELS[submission.targetRole]}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {formatDate(submission.createdAt)}
                        </span>
                        <span>
                          <FormStatusBadge status={submission.status} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
