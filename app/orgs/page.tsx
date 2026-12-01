import { ArrowLeftIcon, PlusIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AdminForm } from "@/components/admin/admin-form";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  canCreateOrganization,
  listMyOrganizations,
} from "@/lib/auth/active-org";
import { ROLE_LABELS, toAppRole } from "@/lib/auth/roles";
import { getClaims } from "@/lib/auth/session";
import { getInitials } from "@/lib/utils";
import { createOrganization } from "./actions";

export const instant = false;

export default async function OrganizationsPage() {
  await connection();

  // Only the auth API is touched here: the picker must render before the org
  // header exists, and profile reads inside an org are gated by org RLS.
  const claims = await getClaims();
  if (!claims) {
    redirect("/login");
  }

  const [orgs, canCreate] = await Promise.all([
    listMyOrganizations(),
    canCreateOrganization(),
  ]);
  const active = orgs.filter((org) => org.status === "active");
  const invited = orgs.filter((org) => org.status === "invited");
  const displayName = claims.fullName?.trim() || claims.email || "کاربر";

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/logo/logo.png"
              alt="پورتال"
              width={40}
              height={40}
              className="size-10 rounded-xl object-contain"
              priority
            />
            <span>
              <span className="block text-sm font-bold">پورتال سازمانی</span>
              <span className="block text-[11px] text-muted-foreground">
                سامانه خدمات کارکنان
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Avatar className="size-8">
              {claims.avatarUrl ? (
                <AvatarImage src={claims.avatarUrl} alt={displayName} />
              ) : null}
              <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
            </Avatar>
            <span className="hidden text-right sm:block">
              <span className="block text-xs font-medium">{displayName}</span>
              <span
                className="block text-[10px] text-muted-foreground"
                dir="ltr"
              >
                {claims.email}
              </span>
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-6 px-6 py-6">
        <div className="space-y-1">
          <h1 className="text-lg font-bold">سازمان‌های من</h1>
          <p className="text-xs text-muted-foreground">
            یک سازمان را انتخاب کنید یا سازمان جدید بسازید.
          </p>
        </div>

      {active.length === 0 ? (
        <div className="space-y-2 rounded-xl border border-dashed bg-background p-4">
          <p className="text-xs text-muted-foreground">
            هنوز عضو هیچ سازمانی نیستید. با لینک دعوت وارد شوید یا سازمان خودتان
            را بسازید.
          </p>
          <p className="text-[11px] text-muted-foreground">
            اگر قبلاً عضو «کوروش پارس» بوده‌اید، با مدیر سازمان یا پشتیبانی تماس
            بگیرید.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {active.map((org) => (
            <Link
              key={org.id}
              href={`/${org.slug}`}
              className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition hover:border-primary/50"
            >
              <span
                className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background"
                style={
                  org.logoBackground
                    ? { backgroundColor: org.logoBackground }
                    : undefined
                }
              >
                <Image
                  src={org.logoUrl ?? "/logo/logo.png"}
                  alt=""
                  width={40}
                  height={40}
                  unoptimized
                  className="size-8 object-contain"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {org.name}
                  {org.isDefault ? (
                    <span className="ms-1.5 rounded-full bg-primary/10 px-1.5 py-0.5 align-middle text-[9px] font-medium text-primary">
                      پیش‌فرض
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                  {ROLE_LABELS[toAppRole(org.role)]} · /{org.slug}
                </span>
              </span>
              <ArrowLeftIcon className="size-4 shrink-0 text-muted-foreground transition group-hover:text-primary" />
            </Link>
          ))}
        </div>
      )}

      {invited.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">دعوت‌های در انتظار</h2>
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {invited.map((org) => (
              <li
                key={org.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="font-medium">{org.name}</span>
                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                  در انتظار پذیرش
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-3 rounded-xl border bg-card p-4">
        <div className="flex items-center gap-2">
          <PlusIcon className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">سازمان جدید</h2>
        </div>
        {canCreate ? (
          <AdminForm
            action={createOrganization}
            submitLabel="ساخت سازمان"
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">نام سازمان *</span>
                <Input
                  name="name"
                  required
                  maxLength={120}
                  placeholder="مثلاً شرکت نمونه"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">
                  نشانی سازمان (انگلیسی) *
                </span>
                <Input
                  name="slug"
                  required
                  maxLength={40}
                  dir="ltr"
                  placeholder="my-company"
                  className="text-left"
                />
              </label>
            </div>
            <p className="text-[11px] text-muted-foreground">
              هر کاربر یک سازمان رایگان می‌تواند بسازد و مالک آن می‌شود. نشانی
              سازمان در آدرس صفحه می‌آید و بعداً قابل تغییر نیست.
            </p>
          </AdminForm>
        ) : (
          <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
            شما از سهمیه یک سازمان رایگان استفاده کرده‌اید. برای ساخت سازمان
            بیشتر با پشتیبانی تماس بگیرید.
          </p>
        )}
      </section>

        <p className="pb-4 text-center text-[10px] text-muted-foreground">
          پورتال سازمانی · سامانه خدمات کارکنان
        </p>
      </main>
    </div>
  );
}
