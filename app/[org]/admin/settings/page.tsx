import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { PaletteIcon, SparklesIcon } from "lucide-react";

import { AdminForm } from "@/components/admin/admin-form";
import { OrgDangerZone } from "@/components/admin/org-danger-zone";
import { Input } from "@/components/ui/input";
import { getMyAccessForOrg } from "@/lib/auth/permissions";
import { getOrgSettings } from "@/lib/data/admin-org-settings";
import { ORG_INDUSTRIES, ORG_MODULES } from "@/lib/org/modules";

import {
  resetOrgLogo,
  updateOrganizationBranding,
  updateOrganizationGeneral,
  updateOrganizationModules,
  uploadOrgLogo,
} from "./actions";

export default function OrgSettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsView />
    </Suspense>
  );
}

async function SettingsView() {
  await connection();

  const org = await getOrgSettings();
  const access = await getMyAccessForOrg(org.id);
  const canManageAccess = access.scopes["permissions.manage"] !== "none";
  const logo = org.logoUrl ?? "/logo/logo.png";

  return (
    <div className="space-y-6">
      <div className="border-b pb-4">
        <h1 className="text-lg font-bold tracking-tight">تنظیمات سازمان</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          نام، لوگو و زیرعنوان سازمان؛ همین‌ها در نوار کناری، سربرگ و صفحه
          سازمان‌ها نمایش داده می‌شوند.
        </p>
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <span
          className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted/30"
          style={
            org.logoBackground
              ? { backgroundColor: org.logoBackground }
              : undefined
          }
        >
          <Image
            src={logo}
            alt=""
            width={48}
            height={48}
            unoptimized
            className="size-11 object-contain"
          />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{org.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {org.tagline ?? "پورتال خدمات کارمندان"}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            پیش‌نمایش لوگو، رنگ پشت لوگو و زیرعنوان فعلی
          </p>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border bg-card p-4">
        <h2 className="text-sm font-semibold">لوگوی سازمان</h2>
        <AdminForm
          action={uploadOrgLogo}
          submitLabel="بارگذاری لوگو"
          className="space-y-2"
        >
          <Input
            type="file"
            name="logo"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="h-9 cursor-pointer py-1.5"
          />
          <p className="text-[11px] text-muted-foreground">
            PNG، JPG، WebP یا SVG تا ۵۱۲ کیلوبایت. با بارگذاری تازه، فایل قبلی
            از فضای ذخیره‌سازی پاک می‌شود.
          </p>
        </AdminForm>
        {org.logoUrl ? (
          <AdminForm
            action={resetOrgLogo}
            submitLabel="بازگشت به لوگوی پیش‌فرض"
            variant="outline"
            size="sm"
            className="border-t pt-3"
          >
            <p className="text-[11px] text-muted-foreground">
              لوگوی فعلی سفارشی است؛ با این دکمه همان نشان پورتال نمایش داده
              می‌شود.
            </p>
            <input type="hidden" name="confirm" value="1" />
          </AdminForm>
        ) : null}
      </section>

      <AdminForm
        action={updateOrganizationBranding}
        submitLabel="ذخیره تنظیمات"
        className="space-y-4 rounded-xl border bg-card p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">نام سازمان *</span>
            <Input name="name" required minLength={2} maxLength={120} defaultValue={org.name} />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">زیرعنوان (اختیاری)</span>
            <Input
              name="tagline"
              maxLength={120}
              defaultValue={org.tagline ?? ""}
              placeholder="پورتال خدمات کارمندان"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">حوزه فعالیت</span>
            <select
              name="industry"
              defaultValue={org.industry ?? ""}
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="">انتخاب نشده</option>
              {ORG_INDUSTRIES.map((industry) => (
                <option key={industry} value={industry}>
                  {industry}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">وب‌سایت</span>
            <Input
              name="website"
              dir="ltr"
              maxLength={200}
              defaultValue={org.website ?? ""}
              placeholder="https://example.com"
              className="text-left"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="text-muted-foreground">توضیح کوتاه شرکت</span>
          <textarea
            name="description"
            rows={3}
            maxLength={1000}
            defaultValue={org.description ?? ""}
            placeholder="شرکت چه کاری انجام می‌دهد و تیم‌تان چند نفر است؟"
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm leading-6 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">رنگ پشت لوگو</span>
            <input
              type="color"
              name="logoBackground"
              defaultValue={org.logoBackground ?? "#f4f4f5"}
              className="h-9 w-full cursor-pointer rounded-lg border border-input bg-transparent p-1"
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-1.5 text-xs">
            <input
              type="checkbox"
              name="useDefaultLogoBackground"
              defaultChecked={!org.logoBackground}
              className="size-4 accent-primary"
            />
            <span className="text-muted-foreground">
              بدون رنگ (شفاف، پیش‌فرض پورتال)
            </span>
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="text-muted-foreground">
            یا نشانی لوگو (اختیاری)
          </span>
          <Input
            name="logoUrl"
            dir="ltr"
            maxLength={500}
            defaultValue={org.logoUrl ?? ""}
            placeholder="/logo/logo.png"
            className="text-left"
          />
        </label>
        <p className="text-[11px] text-muted-foreground">
          آدرس تصویر (با <code dir="ltr">https://</code> یا مسیر داخلی مثل{" "}
          <code dir="ltr">/logo/logo.png</code>). اگر خالی بماند، لوگوی پیش‌فرض
          پورتال استفاده می‌شود.
        </p>

        <div className="rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
          نشانی سازمان: <code dir="ltr">/{org.slug}</code> · طرح: {org.plan} —
          تغییر نشانی از این صفحه ممکن نیست.
        </div>
      </AdminForm>

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <PaletteIcon className="size-3.5" />
        لوگوی پیش‌فرض همان نشان پورتال است؛ برای برند اختصاصی، نشانی تصویر
        سازمان را وارد کنید.
      </p>

      <section className="space-y-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <SparklesIcon className="size-4 text-primary" />
              امکانات سازمان
            </h2>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              بخش‌های خاموش از منو و داشبورد پنهان می‌شوند؛ دسترسی‌ها و داده‌ها
              دست‌نخورده باقی می‌مانند و با روشن‌کردن دوباره برمی‌گردند.
            </p>
          </div>
          <Link
            href={`/${org.slug}/onboarding`}
            className="rounded-lg border px-2.5 py-1 text-[10px] text-muted-foreground transition hover:bg-muted"
          >
            اجرای دوباره پرسشنامه
          </Link>
        </div>

        <AdminForm
          action={updateOrganizationModules}
          submitLabel="ذخیره امکانات"
          className="space-y-3"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {ORG_MODULES.map((module) => (
              <label
                key={module.key}
                className="flex items-start gap-2 rounded-lg border bg-background/60 px-3 py-2 text-xs"
              >
                <input
                  type="checkbox"
                  name={`module_${module.key}`}
                  defaultChecked={org.modules[module.key]}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span className="min-w-0">
                  <span className="block text-[11px] font-medium">
                    {module.label}
                  </span>
                  <span className="block text-[9px] leading-4 text-muted-foreground">
                    {module.description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </AdminForm>
      </section>

      <section className="space-y-3 rounded-xl border bg-card p-4">
        <div>
          <h2 className="text-sm font-semibold">نقش‌ها و دسترسی‌ها</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            این صفحه بخش‌های سازمان (امکانات) را روشن و خاموش می‌کند؛ تعیین اینکه
            هر نقش، تیم یا فرد به چه بخشی دسترسی دارد در «کاربران و دسترسی»
            انجام می‌شود.
          </p>
        </div>
        {canManageAccess ? (
          <Link
            href={`/${org.slug}/admin/users?view=access`}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-medium transition hover:bg-muted"
          >
            مدیریت نقش‌ها، تیم‌ها و استثناهای افراد
          </Link>
        ) : (
          <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
            مدیریت دسترسی‌ها در اختیار مالک سازمان است؛ برای تغییر آن با مالک
            تماس بگیرید.
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-xl border bg-card p-4">
        <div>
          <h2 className="text-sm font-semibold">تنظیمات عمومی</h2>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            صفحه‌ای که اعضا با بازکردن نشانی سازمان می‌بینند. هر دو گزینه همیشه
            در دسترس‌اند؛ این تنظیم فقط انتخاب اولیه است.
          </p>
        </div>
        <AdminForm
          action={updateOrganizationGeneral}
          submitLabel="ذخیره تنظیمات عمومی"
          className="space-y-3"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex items-start gap-2 rounded-lg border bg-background/60 px-3 py-2 text-xs">
              <input
                type="radio"
                name="home"
                value="board"
                defaultChecked={org.home === "board"}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="min-w-0">
                <span className="block text-[11px] font-medium">
                  برد سازمان
                </span>
                <span className="block text-[9px] leading-4 text-muted-foreground">
                  اعلان‌ها و نگاه کلی سازمان؛ مناسب تیم‌های کوچک.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 rounded-lg border bg-background/60 px-3 py-2 text-xs">
              <input
                type="radio"
                name="home"
                value="tabs"
                defaultChecked={org.home === "tabs"}
                className="mt-0.5 size-4 accent-primary"
              />
              <span className="min-w-0">
                <span className="block text-[11px] font-medium">
                  تب‌های کارمندان
                </span>
                <span className="block text-[9px] leading-4 text-muted-foreground">
                  ناهار، سرویس‌ها و کانفیگ؛ مناسب استفاده روزمره کارمندان.
                </span>
              </span>
            </label>
          </div>
        </AdminForm>
      </section>

      {org.onboardedAt ? null : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-[11px]">
          <span className="text-muted-foreground">
            راه‌اندازی سازمان کامل نشده است؛ با پرسشنامه، امکانات و اطلاعات
            شرکت را یک‌جا تنظیم کنید.
          </span>
          <Link
            href={`/${org.slug}/onboarding`}
            className="rounded-lg bg-primary px-2.5 py-1 text-[10px] font-medium text-primary-foreground transition hover:bg-primary/80"
          >
            تکمیل راه‌اندازی
          </Link>
        </div>
      )}

      <OrgDangerZone
        slug={org.slug}
        orgName={org.name}
        canDelete={org.canDelete}
      />
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted/50" />
      <div className="h-24 animate-pulse rounded-xl bg-muted/50" />
      <div className="h-64 animate-pulse rounded-xl bg-muted/50" />
    </div>
  );
}
