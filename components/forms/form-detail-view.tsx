import Link from "next/link";
import {
  ArrowRightIcon,
  Building2Icon,
  CalendarClockIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  InboxIcon,
  PaperclipIcon,
  PrinterIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UserIcon,
  XCircleIcon,
} from "lucide-react";

import {
  cancelFormRequest,
  decideManagerStep,
  decideReviewStep,
  deleteFormAttachment,
} from "@/lib/forms/actions";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { DecisionForm } from "@/components/forms/decision-form";
import { FormAttachments } from "@/components/forms/form-attachments";
import { FormStatusBadge } from "@/components/forms/form-status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  FORM_EVENT_LABELS,
  FORM_TARGET_ROLE_LABELS,
  formatFormValue,
  type FormSubmissionDetail,
} from "@/lib/forms/types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

function formatDate(iso: string | null): string {
  return iso ? dateFormatter.format(new Date(iso)) : "—";
}

function SignatureCard({
  title,
  name,
  data,
  date,
  note,
  tone = "default",
}: {
  title: string;
  name: string | null;
  data: string | null;
  date: string | null;
  note: string | null;
  tone?: "default" | "success" | "danger";
}) {
  const hasSignature = Boolean(name && data);
  const border =
    tone === "success"
      ? "border-emerald-300/60"
      : tone === "danger"
        ? "border-rose-300/60"
        : "border-border";

  return (
    <div className={cn("rounded-xl border bg-card p-3", border)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold">{title}</span>
        <span className="text-[10px] text-muted-foreground">
          {formatDate(date)}
        </span>
      </div>

      {hasSignature ? (
        <>
          <div className="mt-2 flex h-20 items-center justify-center overflow-hidden rounded-lg border bg-white p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data ?? undefined}
              alt={`امضای ${name ?? title}`}
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <p className="mt-1.5 text-xs font-medium">{name}</p>
          {note ? (
            <p className="mt-1 whitespace-pre-line text-[10px] leading-5 text-muted-foreground">
              {note}
            </p>
          ) : null}
        </>
      ) : (
        <div className="mt-2 flex h-20 items-center justify-center rounded-lg border border-dashed bg-muted/20 text-[10px] text-muted-foreground">
          هنوز امضا نشده است
        </div>
      )}
    </div>
  );
}

function Timeline({ detail }: { detail: FormSubmissionDetail }) {
  return (
    <ol className="relative space-y-3 border-r border-border/70 pr-4">
      {detail.events.map((event) => {
        const negative =
          event.action === "rejected" ||
          event.action === "manager_rejected" ||
          event.action === "cancelled";
        const positive =
          event.action === "approved" || event.action === "manager_approved";

        return (
          <li key={event.id} className="relative">
            <span
              className={cn(
                "absolute -right-[1.42rem] top-1 flex size-3 items-center justify-center rounded-full border-2 border-background",
                negative
                  ? "bg-rose-500"
                  : positive
                    ? "bg-emerald-500"
                    : "bg-primary",
              )}
            />
            <p className="text-[11px] font-medium">
              {FORM_EVENT_LABELS[event.action]}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-muted-foreground">
              <span>{event.actorName ?? "سامانه"}</span>
              <span>·</span>
              <span>{formatDate(event.createdAt)}</span>
            </p>
            {event.note ? (
              <p className="mt-1 whitespace-pre-line rounded-lg bg-muted/30 px-2 py-1.5 text-[10px] leading-5 text-foreground/80">
                {event.note}
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export function FormDetailView({
  detail,
  orgSlug,
  viewerName,
}: {
  detail: FormSubmissionDetail;
  orgSlug: string;
  viewerName: string;
}) {
  const activeStatus =
    detail.status === "pending_manager" || detail.status === "pending_review";

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Link
          href={`/${orgSlug}/forms`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowRightIcon className="size-3.5" />
          بازگشت به فرم‌ها
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FormStatusBadge status={detail.status} />
              <Badge variant="outline" className="h-auto px-2 py-0.5 text-[10px]">
                {detail.formTitle}
              </Badge>
              <span className="text-[10px] text-muted-foreground">
                شناسه: {detail.id.slice(0, 8)}
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight">
              {detail.subject}
            </h1>
            <p className="mt-1 text-[11px] text-muted-foreground">
              ثبت‌شده توسط {detail.requesterName}
              {detail.requesterDepartmentName
                ? ` · ${detail.requesterDepartmentName}`
                : ""}{" "}
              · {formatDate(detail.createdAt)}
            </p>
          </div>

          <Link
            href={`/${orgSlug}/forms/${detail.id}/print`}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            <PrinterIcon className="size-3.5" />
            چاپ / PDF
          </Link>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="text-sm font-semibold">پاسخ‌های فرم</h2>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              {detail.fields.map((field) => {
                const value = formatFormValue(field, detail.data[field.key]);
                const long = field.type === "textarea";

                return (
                  <div
                    key={field.key}
                    className={cn(
                      "rounded-xl border border-border/70 bg-muted/10 px-3 py-2",
                      long ? "sm:col-span-2" : "",
                    )}
                  >
                    <dt className="text-[10px] text-muted-foreground">
                      {field.label}
                    </dt>
                    <dd
                      className={cn(
                        "mt-1 text-xs",
                        long ? "whitespace-pre-line leading-6" : "font-medium",
                      )}
                    >
                      {value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <PaperclipIcon className="size-4 text-muted-foreground" />
              پیوست‌ها
              <span className="rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground">
                {detail.files.length}
              </span>
            </h2>
            <div className="mt-3">
              <FormAttachments files={detail.files} />
            </div>

            {detail.canCancel && detail.files.length > 0 ? (
              <div className="mt-3 space-y-1.5 border-t pt-3">
                <p className="text-[10px] text-muted-foreground">
                  تا پیش از تصمیم نهایی می‌توانید پیوست‌ها را حذف کنید.
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {detail.files.map((file) => (
                    <li key={file.id}>
                      <AdminForm
                        action={deleteFormAttachment}
                        hideSubmit
                        className="inline-flex"
                      >
                        <input type="hidden" name="file_id" value={file.id} />
                        <ConfirmSubmit
                          message={`پیوست «${file.fileName}» حذف شود؟`}
                        >
                          <span className="inline-flex items-center gap-1">
                            <Trash2Icon className="size-3" />
                            {file.fileName}
                          </span>
                        </ConfirmSubmit>
                      </AdminForm>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <ShieldCheckIcon className="size-4 text-primary" />
              امضاها
            </h2>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <SignatureCard
                title="امضای درخواست‌دهنده"
                name={detail.requesterSignatureName}
                data={detail.requesterSignatureData}
                date={detail.createdAt}
                note={null}
              />
              <SignatureCard
                title="امضای مدیر تیم"
                name={detail.managerSignatureName}
                data={detail.managerSignatureData}
                date={detail.managerDecidedAt}
                note={detail.managerNote}
                tone={
                  detail.status === "rejected" && detail.managerDecidedAt
                    ? "danger"
                    : "default"
                }
              />
              <SignatureCard
                title="امضای تصمیم نهایی"
                name={detail.reviewerSignatureName}
                data={detail.reviewerSignatureData}
                date={detail.reviewedAt}
                note={detail.reviewerNote}
                tone={
                  detail.status === "approved"
                    ? "success"
                    : detail.status === "rejected"
                      ? "danger"
                      : "default"
                }
              />
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          {detail.canApproveManager ? (
            <section className="rounded-2xl border border-amber-300/60 bg-amber-50/40 p-4 dark:border-amber-400/30 dark:bg-amber-400/5">
              <DecisionForm
                action={decideManagerStep}
                id={detail.id}
                defaultTargetRole={detail.targetRole}
                defaultSignerName={viewerName}
                showTargetRole
                title="تصمیم مدیر تیم"
                description="درخواست را تأیید و به نقش مقصد ارجاع دهید، یا آن را رد کنید. امضای شما در فرم ثبت می‌شود."
              />
            </section>
          ) : null}

          {detail.canReview ? (
            <section className="rounded-2xl border border-sky-300/60 bg-sky-50/40 p-4 dark:border-sky-400/30 dark:bg-sky-400/5">
              <DecisionForm
                action={decideReviewStep}
                id={detail.id}
                defaultTargetRole={detail.targetRole}
                defaultSignerName={viewerName}
                showTargetRole={false}
                title="تصمیم نهایی"
                description={`این درخواست به نقش «${FORM_TARGET_ROLE_LABELS[detail.targetRole]}» ارجاع شده است. تصمیم شما پرونده را می‌بندد.`}
              />
            </section>
          ) : null}

          {detail.canCancel ? (
            <section className="rounded-2xl border bg-card p-4">
              <AdminForm
                action={cancelFormRequest}
                hideSubmit
                className="flex items-center justify-between gap-2"
              >
                <input type="hidden" name="id" value={detail.id} />
                <div>
                  <h3 className="text-xs font-semibold">لغو درخواست</h3>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    تا پیش از تصمیم نهایی می‌توانید درخواست را لغو کنید.
                  </p>
                </div>
                <ConfirmSubmit message="این درخواست لغو شود؟">
                  <span className="inline-flex items-center gap-1">
                    <XCircleIcon className="size-3" />
                    لغو
                  </span>
                </ConfirmSubmit>
              </AdminForm>
            </section>
          ) : null}

          {!activeStatus ? (
            <section className="flex items-start gap-2 rounded-2xl border bg-card p-4 text-[11px] leading-6">
              {detail.status === "approved" ? (
                <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              ) : detail.status === "rejected" ? (
                <XCircleIcon className="mt-0.5 size-4 shrink-0 text-rose-600" />
              ) : (
                <InboxIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <p>
                {detail.status === "approved"
                  ? "این درخواست تأیید نهایی شده است. نسخه چاپی را برای بایگانی دریافت کنید."
                  : detail.status === "rejected"
                    ? "این درخواست رد شده است. توضیحات تصمیم در بخش امضاها آمده است."
                    : "این درخواست توسط درخواست‌دهنده لغو شده است."}
              </p>
            </section>
          ) : null}

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <ClipboardCheckIcon className="size-4 text-muted-foreground" />
              گردش کار
            </h2>
            <div className="mt-3">
              <Timeline detail={detail} />
            </div>
          </section>

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="text-sm font-semibold">مشخصات</h2>
            <dl className="mt-3 space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1 text-muted-foreground">
                  <UserIcon className="size-3" />
                  درخواست‌دهنده
                </dt>
                <dd className="font-medium">{detail.requesterName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1 text-muted-foreground">
                  <Building2Icon className="size-3" />
                  واحد
                </dt>
                <dd className="font-medium">
                  {detail.requesterDepartmentName ?? "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1 text-muted-foreground">
                  <ShieldCheckIcon className="size-3" />
                  مقصد
                </dt>
                <dd className="font-medium">
                  {FORM_TARGET_ROLE_LABELS[detail.targetRole]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1 text-muted-foreground">
                  <CalendarDaysIcon className="size-3" />
                  ثبت
                </dt>
                <dd className="font-medium">{formatDate(detail.createdAt)}</dd>
              </div>
              {detail.managerName ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1 text-muted-foreground">
                    <UserIcon className="size-3" />
                    مدیر تیم
                  </dt>
                  <dd className="font-medium">{detail.managerName}</dd>
                </div>
              ) : null}
              {detail.reviewerName ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1 text-muted-foreground">
                    <CalendarClockIcon className="size-3" />
                    تصمیم نهایی
                  </dt>
                  <dd className="font-medium">{detail.reviewerName}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
