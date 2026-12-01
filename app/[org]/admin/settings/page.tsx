import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { PaletteIcon } from "lucide-react";

import { AdminForm } from "@/components/admin/admin-form";
import { Input } from "@/components/ui/input";
import { getOrgSettings } from "@/lib/data/admin-org-settings";

import { resetOrgLogo, updateOrganizationBranding, uploadOrgLogo } from "./actions";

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
