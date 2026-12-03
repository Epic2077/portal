import Link from "next/link";
import {
  ArrowLeftIcon,
  ClipboardCheckIcon,
  ClipboardListIcon,
  FilePlus2Icon,
  FileTextIcon,
  InboxIcon,
  LayersIcon,
  PrinterIcon,
  Settings2Icon,
} from "lucide-react";

import { FormStatusBadge } from "@/components/forms/form-status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  FORM_TARGET_ROLE_LABELS,
  type FormSubmissionSummary,
  type FormsOverview,
} from "@/lib/forms/types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});

function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

function QueueItem({
  form,
  orgSlug,
  showRequester,
}: {
  form: FormSubmissionSummary;
  orgSlug: string;
  showRequester?: boolean;
}) {
  return (
    <Link
      href={`/${orgSlug}/forms/${form.id}`}
      className="group flex items-start gap-3 rounded-xl border bg-card p-3 transition-all hover:border-primary/40 hover:bg-muted/20"
    >
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <FileTextIcon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{form.subject}</span>
          <Badge variant="outline" className="h-auto px-1.5 py-0 text-[9px]">
            {form.formTitle}
          </Badge>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
          {showRequester ? (
            <>
              <span>{form.requesterName}</span>
              {form.requesterDepartmentName ? (
                <span>· {form.requesterDepartmentName}</span>
              ) : null}
              <span>·</span>
            </>
          ) : null}
          <span>{formatDate(form.createdAt)}</span>
          <span>·</span>
          <span>مقصد: {FORM_TARGET_ROLE_LABELS[form.targetRole]}</span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <FormStatusBadge status={form.status} />
        <ArrowLeftIcon className="size-3.5 text-muted-foreground transition-transform group-hover:-translate-x-0.5" />
      </span>
    </Link>
  );
}

function Section({
  title,
  description,
  icon,
  forms,
  orgSlug,
  showRequester,
  emptyText,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  forms: FormSubmissionSummary[];
  orgSlug: string;
  showRequester?: boolean;
  emptyText: string;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            {icon}
            {title}
            <span className="rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground">
              {forms.length}
            </span>
          </h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {description}
          </p>
        </div>
      </div>

      {forms.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center text-[11px] text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <div className="space-y-2">
          {forms.map((form) => (
            <QueueItem
              key={form.id}
              form={form}
              orgSlug={orgSlug}
              showRequester={showRequester}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">{label}</span>
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-lg",
            tone,
          )}
        >
          {icon}
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[10px] text-muted-foreground">{hint}</p>
    </div>
  );
}

export function FormsOverviewView({
  data,
  orgSlug,
}: {
  data: FormsOverview;
  orgSlug: string;
}) {
  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">فرم‌ها و درخواست‌ها</h1>
          <p className="mt-1 max-w-2xl text-xs leading-6 text-muted-foreground">
            درخواست‌های سازمانی را ثبت کنید، روند تأیید را دنبال کنید و نسخه
            چاپی یا PDF آن را با امضا و پیوست‌ها نگه دارید.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.canManage ? (
            <Link
              href={`/${orgSlug}/admin/forms`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              <Settings2Icon className="size-3.5" />
              مدیریت فرم‌ها
            </Link>
          ) : null}
          <Link
            href={`/${orgSlug}/forms/new`}
            className={cn(buttonVariants())}
          >
            <FilePlus2Icon className="size-3.5" />
            فرم جدید
          </Link>
        </div>
      </header>

      {!data.available ? (
        <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center">
          <LayersIcon className="mx-auto size-8 text-muted-foreground" />
          <h2 className="mt-3 text-sm font-semibold">
            جدول‌های فرم هنوز ساخته نشده‌اند
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            مهاجرت <code>20261203120000_forms_workflow.sql</code> را اعمال کنید.
          </p>
        </div>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-3">
            <StatCard
              label="درخواست‌های من"
              value={data.myForms.length}
              hint={`${data.openCount} مورد در حال بررسی`}
              icon={<FileTextIcon className="size-3.5" />}
              tone="bg-primary/10 text-primary"
            />
            <StatCard
              label="در انتظار تأیید من"
              value={data.approvals.length}
              hint={
                data.canApprove
                  ? "درخواست اعضای تیم برای تأیید مدیر"
                  : "دسترسی تأیید مدیر را ندارید"
              }
              icon={<ClipboardCheckIcon className="size-3.5" />}
              tone="bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
            />
            <StatCard
              label="صندوق ورودی"
              value={data.inbox.length}
              hint={
                data.canReview
                  ? "درخواست‌های ارجاع‌شده به نقش شما"
                  : "دسترسی بررسی نهایی را ندارید"
              }
              icon={<InboxIcon className="size-3.5" />}
              tone="bg-sky-100 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
            />
          </section>

          {(data.canApprove || data.canManage) && (
            <Section
              title="در انتظار تأیید من"
              description="فرم‌های اعضای تیم که پیش از ارجاع به مرحله بعد به تصمیم شما نیاز دارند."
              icon={<ClipboardCheckIcon className="size-4 text-amber-600" />}
              forms={data.approvals}
              orgSlug={orgSlug}
              showRequester
              emptyText="در حال حاضر درخواستی برای تأیید شما وجود ندارد."
            />
          )}

          {data.canReview && (
            <Section
              title="صندوق ورودی بررسی"
              description="درخواست‌هایی که مدیر تیم تأیید کرده و به نقش شما ارجاع داده است."
              icon={<InboxIcon className="size-4 text-sky-600" />}
              forms={data.inbox}
              orgSlug={orgSlug}
              showRequester
              emptyText="صندوق ورودی خالی است."
            />
          )}

          <Section
            title="فرم‌های من"
            description="همه درخواست‌های ثبت‌شده توسط شما، از جدیدترین."
            icon={<ClipboardListIcon className="size-4 text-primary" />}
            forms={data.myForms}
            orgSlug={orgSlug}
            emptyText="هنوز فرمی ثبت نکرده‌اید. با دکمه «فرم جدید» شروع کنید."
          />

          <div className="flex items-start gap-2 rounded-2xl border border-dashed bg-muted/20 p-4 text-[11px] leading-6 text-muted-foreground">
            <PrinterIcon className="mt-0.5 size-4 shrink-0" />
            <p>
              در صفحه هر فرم، دکمه «چاپ / PDF» یک نسخه رسمی A4 با امضاها و
              پیوست‌های تصویری تولید می‌کند.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
