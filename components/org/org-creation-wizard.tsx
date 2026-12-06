"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowLeftIcon,
  Building2Icon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CoffeeIcon,
  CopyIcon,
  FileTextIcon,
  FolderKanbanIcon,
  Loader2Icon,
  MegaphoneIcon,
  NetworkIcon,
  PaletteIcon,
  SparklesIcon,
  UserPlusIcon,
  UsersIcon,
  UtensilsIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_ORG_MODULES,
  ORG_INDUSTRIES,
  ORG_MODULES,
  type OrgModuleKey,
  type OrgModules,
} from "@/lib/org/modules";
import { cn } from "@/lib/utils";

import { createOrganizationFromWizard } from "@/app/orgs/new/actions";
import {
  createOnboardingInvite,
  createOnboardingTeam,
  uploadOnboardingLogo,
} from "@/app/[org]/onboarding/actions";

const MODULE_ICONS: Record<
  OrgModuleKey,
  React.ComponentType<{ className?: string }>
> = {
  lunch: UtensilsIcon,
  services: CoffeeIcon,
  config: NetworkIcon,
  forms: FileTextIcon,
  projects: FolderKanbanIcon,
  board: MegaphoneIcon,
  directory: UsersIcon,
};

const STEPS = [
  { key: "company", title: "شرکت" },
  { key: "features", title: "امکانات" },
  { key: "brand", title: "برند" },
  { key: "people", title: "تیم و افراد" },
] as const;

const INVITE_ROLES = [
  { value: "employee", label: "کارمند" },
  { value: "manager", label: "مدیر تیم" },
  { value: "ceo", label: "مدیرعامل" },
  { value: "admin", label: "مدیر سیستم" },
] as const;

/**
 * The whole organization interview, run *before* the dashboard: company → the
 * modules it needs → branding (this step creates the org) → teams and invite
 * links. Everything the wizard needs is answered here, so the first visit to
 * `/{org}` already shows a finished portal.
 */
export function OrgCreationWizard() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [description, setDescription] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoBackground, setLogoBackground] = useState("#f4f4f5");
  const [modules, setModules] = useState<OrgModules>({
    ...DEFAULT_ORG_MODULES,
  });

  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);

  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [teamName, setTeamName] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("employee");
  const [maxUses, setMaxUses] = useState(20);
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const enabledCount = ORG_MODULES.filter(
    (module) => modules[module.key],
  ).length;
  const companyReady = name.trim().length >= 2 && /^[a-z0-9][a-z0-9-]{2,39}$/.test(slug);

  const toggleModule = (key: OrgModuleKey) => {
    setModules((current) => ({ ...current, [key]: !current[key] }));
  };

  const createOrganization = () => {
    if (pending || !companyReady) return;
    startTransition(async () => {
      const result = await createOrganizationFromWizard({
        name,
        slug,
        website,
        industry,
        description,
        tagline,
        logoUrl,
        logoBackground: logoBackground === "#f4f4f5" ? "" : logoBackground,
        modules,
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setOrganizationId(result.organizationId);
      setCreatedSlug(result.slug);
      toast.success("سازمان ساخته شد؛ حالا تیم و دعوت‌ها را تنظیم کنید.");
      setStep(3);
      // No router.refresh() here: `/orgs/new` redirects to the picker once the
      // free quota is used, which would throw the owner out of the wizard.
    });
  };

  const finish = () => {
    if (!createdSlug) {
      return;
    }
    router.replace(`/${createdSlug}`);
    router.refresh();
  };

  const addTeam = () => {
    if (pending || !organizationId || teamName.trim().length < 2) return;
    startTransition(async () => {
      const result = await createOnboardingTeam(teamName, organizationId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setTeams((current) => [
        ...current,
        { id: `pending-${current.length}`, name: teamName.trim() },
      ]);
      setTeamName("");
    });
  };

  const addInvite = () => {
    if (pending || !organizationId) return;
    startTransition(async () => {
      const result = await createOnboardingInvite({
        role: inviteRole,
        maxUses,
        expiresInDays,
        organizationId,
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setInviteUrl(result.inviteUrl ?? null);
      toast.success(result.message);
    });
  };

  const copyInvite = async () => {
    if (!inviteUrl) return;
    const absolute = new URL(inviteUrl, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(absolute);
      toast.success("لینک دعوت کپی شد.");
    } catch {
      toast.error("کپی انجام نشد؛ لینک را دستی انتخاب کنید.");
    }
  };

  const uploadLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !organizationId) return;
    const formData = new FormData();
    formData.append("logo", file);
    formData.append("organization_id", organizationId);
    setUploading(true);
    try {
      const result = await uploadOnboardingLogo(formData);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setLogoUrl(result.url);
      toast.success("لوگو بارگذاری شد.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted/30"
            style={
              logoBackground && logoBackground !== "#f4f4f5"
                ? { backgroundColor: logoBackground }
                : undefined
            }
          >
            <Image
              src={logoUrl || "/logo/logo.png"}
              alt=""
              width={44}
              height={44}
              unoptimized
              className="size-9 object-contain"
            />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight">ساخت سازمان</h1>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {name || "سازمان جدید"} · قدم {step + 1} از {STEPS.length}:{" "}
              {STEPS[step].title}
            </p>
          </div>
        </div>
        <Link
          href="/orgs"
          className="rounded-lg border px-3 py-1.5 text-[11px] text-muted-foreground transition hover:bg-muted"
        >
          بازگشت به سازمان‌ها
        </Link>
      </header>

      <nav
        aria-label="مراحل ساخت سازمان"
        className="flex items-center gap-1 overflow-x-auto rounded-xl border bg-muted/30 p-1"
      >
        {STEPS.map((item, index) => {
          const selected = index === step;
          const done = index < step;
          const locked = !createdSlug && index > 2;
          return (
            <button
              key={item.key}
              type="button"
              disabled={locked || (index > 2 && !createdSlug)}
              onClick={() => setStep(index)}
              aria-current={selected ? "step" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[10px] font-medium transition-colors disabled:opacity-40",
                selected
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-4 items-center justify-center rounded-full text-[9px]",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : done
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <CheckIcon className="size-2.5" /> : index + 1}
              </span>
              {item.title}
            </button>
          );
        })}
      </nav>

      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        {createdSlug && step < 3 ? (
          <p className="mb-3 rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-[10px] leading-4 text-muted-foreground">
            این بخش ذخیره شده است؛ برای ویرایش بعدی از «تنظیمات سازمان» استفاده
            کنید.
          </p>
        ) : null}
        <fieldset
          disabled={Boolean(createdSlug) && step < 3}
          className="min-w-0 space-y-4"
        >
        {step === 0 ? (
          <div className="space-y-4">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <Building2Icon className="size-4 text-primary" />
                شرکت شما چه نام دارد؟
              </h2>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                نام و نشانی سازمان همین حالا در آدرس پورتال استفاده می‌شود؛
                اطلاعات دیگر را می‌توانید بعداً از تنظیمات سازمان ویرایش کنید.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">نام سازمان *</span>
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={120}
                  placeholder="مثلاً شرکت نمونه"
                  autoFocus
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">
                  نشانی سازمان (انگلیسی) *
                </span>
                <Input
                  value={slug}
                  onChange={(event) =>
                    setSlug(
                      event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    )
                  }
                  maxLength={40}
                  dir="ltr"
                  placeholder="my-company"
                  className="text-left"
                />
                <span className="block text-[10px] text-muted-foreground">
                  ۳ تا ۴۰ کاراکتر انگلیسی، عدد یا خط تیره؛ بعداً قابل تغییر نیست.
                </span>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">حوزه فعالیت</span>
                <select
                  value={industry}
                  onChange={(event) => setIndustry(event.target.value)}
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="">انتخاب نشده</option>
                  {ORG_INDUSTRIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">وب‌سایت</span>
                <Input
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  dir="ltr"
                  maxLength={200}
                  placeholder="https://example.com"
                  className="text-left"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-muted-foreground">شرکت چه کاری می‌کند؟</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="توضیح کوتاه درباره شرکت و اندازه تیم"
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm leading-6 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <SparklesIcon className="size-4 text-primary" />
                چه بخش‌هایی نیاز دارید؟
              </h2>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                بخش‌های خاموش از منو و داشبورد پنهان می‌شوند (مثلاً اگر ناهار
                ندارید). هر زمان از تنظیمات سازمان می‌توانید روشن یا خاموش کنید.
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {ORG_MODULES.map((module) => {
                const Icon = MODULE_ICONS[module.key];
                const enabled = modules[module.key];
                return (
                  <button
                    key={module.key}
                    type="button"
                    onClick={() => toggleModule(module.key)}
                    aria-pressed={enabled}
                    className={cn(
                      "flex items-start gap-2.5 rounded-xl border p-3 text-start transition-colors",
                      enabled
                        ? "border-primary/40 bg-primary/5"
                        : "bg-background/60 hover:bg-muted/40",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                        enabled
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-medium">
                        {module.label}
                      </span>
                      <span className="mt-0.5 block text-[9px] leading-4 text-muted-foreground">
                        {module.description}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "mt-1 flex size-4 shrink-0 items-center justify-center rounded-full border",
                        enabled
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border",
                      )}
                    >
                      {enabled ? <CheckIcon className="size-2.5" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-[10px] text-muted-foreground">
              {enabledCount} بخش انتخاب شده است.
            </p>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <PaletteIcon className="size-4 text-primary" />
                برند سازمان
              </h2>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                با زدن «ساخت سازمان» همین اطلاعات ذخیره می‌شوند و وارد پورتال
                می‌شوید؛ لوگوی فایل را در قدم بعد بارگذاری کنید.
              </p>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-muted-foreground">زیرعنوان سازمان</span>
              <Input
                value={tagline}
                onChange={(event) => setTagline(event.target.value)}
                maxLength={120}
                placeholder="پورتال خدمات کارمندان"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-muted-foreground">
                نشانی لوگو (اختیاری)
              </span>
              <Input
                value={logoUrl}
                onChange={(event) => setLogoUrl(event.target.value)}
                dir="ltr"
                maxLength={500}
                placeholder="/logo/logo.png"
                className="text-left"
              />
            </label>

            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">رنگ پشت لوگو</span>
                <input
                  type="color"
                  value={logoBackground}
                  onChange={(event) => setLogoBackground(event.target.value)}
                  className="h-9 w-24 cursor-pointer rounded-lg border border-input bg-transparent p-1"
                />
              </label>
              <button
                type="button"
                onClick={() => setLogoBackground("#f4f4f5")}
                className="rounded-lg border px-2.5 py-1.5 text-[10px] text-muted-foreground transition hover:bg-muted"
              >
                بدون رنگ (شفاف)
              </button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <UsersIcon className="size-4 text-primary" />
                تیم‌ها و دعوت همکاران
              </h2>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                می‌توانید همین حالا تیم‌های اصلی را بسازید، لوگو را بارگذاری کنید
                و یک لینک دعوت برای همکاران بفرستید. همه این‌ها بعداً از
                «کاربران و دسترسی» هم قابل تغییرند.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/20 p-3">
              <span className="text-[11px] font-medium">لوگوی سازمان</span>
              <Input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={uploadLogo}
                disabled={uploading || !organizationId}
                className="h-9 max-w-64 cursor-pointer py-1.5"
              />
              {uploading ? (
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Loader2Icon className="size-3 animate-spin" /> در حال بارگذاری
                </span>
              ) : null}
            </div>

            <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
              <h3 className="text-[11px] font-semibold">تیم‌ها</h3>
              {teams.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {teams.map((team) => (
                    <span
                      key={team.id}
                      className="rounded-full bg-background px-2 py-1 text-[10px] ring-1 ring-border"
                    >
                      {team.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[9px] text-muted-foreground">
                  هنوز تیمی ساخته نشده است.
                </p>
              )}
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-40 flex-1 space-y-1 text-[10px]">
                  <span className="text-muted-foreground">نام تیم</span>
                  <Input
                    value={teamName}
                    onChange={(event) => setTeamName(event.target.value)}
                    maxLength={80}
                    placeholder="مثلاً فنی، فروش، منابع انسانی"
                    className="h-8 text-xs"
                  />
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addTeam}
                  disabled={pending || teamName.trim().length < 2}
                  className="gap-1"
                >
                  <UserPlusIcon className="size-3.5" />
                  افزودن تیم
                </Button>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
              <h3 className="text-[11px] font-semibold">لینک دعوت</h3>
              <p className="text-[9px] leading-4 text-muted-foreground">
                هر کسی این لینک را باز کند می‌تواند حساب بسازد و عضو سازمان شود.
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="space-y-1 text-[10px]">
                  <span className="text-muted-foreground">نقش</span>
                  <select
                    value={inviteRole}
                    onChange={(event) => setInviteRole(event.target.value)}
                    className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {INVITE_ROLES.map((role) => (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-[10px]">
                  <span className="text-muted-foreground">حداکثر استفاده</span>
                  <Input
                    type="number"
                    min={1}
                    max={500}
                    value={maxUses}
                    onChange={(event) => setMaxUses(Number(event.target.value))}
                    className="h-8 text-xs tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-[10px]">
                  <span className="text-muted-foreground">اعتبار (روز)</span>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={expiresInDays}
                    onChange={(event) =>
                      setExpiresInDays(Number(event.target.value))
                    }
                    className="h-8 text-xs tabular-nums"
                  />
                </label>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={addInvite}
                disabled={pending || !organizationId}
                className="gap-1"
              >
                {pending ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <UserPlusIcon className="size-3.5" />
                )}
                ساخت لینک دعوت
              </Button>

              {inviteUrl ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-background p-2">
                  <code
                    dir="ltr"
                    className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground"
                  >
                    {new URL(inviteUrl, "http://localhost").pathname}
                  </code>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={copyInvite}
                    className="gap-1"
                  >
                    <CopyIcon className="size-3" />
                    کپی
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        </fieldset>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0 || pending}
          className="gap-1"
        >
          <ChevronRightIcon className="size-3.5" />
          مرحله قبل
        </Button>

        {step === 0 || step === 1 ? (
          <Button
            type="button"
            size="sm"
            onClick={() => setStep((current) => current + 1)}
            disabled={pending || (step === 0 && !companyReady)}
            className="gap-1"
          >
            مرحله بعد
            <ChevronLeftIcon className="size-3.5" />
          </Button>
        ) : step === 2 ? (
          createdSlug ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setStep(3)}
              disabled={pending}
              className="gap-1"
            >
              ادامه
              <ChevronLeftIcon className="size-3.5" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={createOrganization}
              disabled={pending || !companyReady}
              className="gap-1.5"
            >
              {pending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SparklesIcon className="size-4" />
              )}
              ساخت سازمان و ادامه
            </Button>
          )
        ) : (
          <Button
            type="button"
            onClick={finish}
            disabled={pending || !createdSlug}
            className="gap-1.5"
          >
            <ArrowLeftIcon className="size-4" />
            پایان و ورود به سازمان
          </Button>
        )}
      </footer>
    </div>
  );
}
