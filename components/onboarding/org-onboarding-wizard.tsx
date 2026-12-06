"use client";

import Image from "next/image";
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
  UploadIcon,
  UserPlusIcon,
  UsersIcon,
  UtensilsIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ORG_INDUSTRIES,
  ORG_MODULES,
  type OrgModuleKey,
  type OrgModules,
} from "@/lib/org/modules";
import { cn } from "@/lib/utils";

import {
  createOnboardingInvite,
  createOnboardingTeam,
  dismissOrganizationOnboarding,
  saveOrganizationOnboarding,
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
  { key: "company", title: "درباره شرکت" },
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

export type OnboardingInitial = {
  name: string;
  website: string;
  industry: string;
  description: string;
  tagline: string;
  logoUrl: string;
  logoBackground: string;
  modules: OrgModules;
  onboarded: boolean;
  teams: { id: string; name: string }[];
};

export function OrgOnboardingWizard({
  orgSlug,
  initial,
}: {
  orgSlug: string;
  initial: OnboardingInitial;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(initial.name);
  const [website, setWebsite] = useState(initial.website);
  const [industry, setIndustry] = useState(initial.industry);
  const [description, setDescription] = useState(initial.description);
  const [tagline, setTagline] = useState(initial.tagline);
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl);
  const [logoBackground, setLogoBackground] = useState(
    initial.logoBackground || "#f4f4f5",
  );
  const [modules, setModules] = useState<OrgModules>(initial.modules);

  const [teams, setTeams] = useState(initial.teams);
  const [teamName, setTeamName] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("employee");
  const [maxUses, setMaxUses] = useState(20);
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const enabledCount =
    ORG_MODULES.filter((module) => modules[module.key]).length;

  const toggleModule = (key: OrgModuleKey) => {
    setModules((current) => ({ ...current, [key]: !current[key] }));
  };

  const finish = () => {
    if (pending) return;
    startTransition(async () => {
      const result = await saveOrganizationOnboarding({
        name,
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
      toast.success("راه‌اندازی ذخیره شد.");
      router.push(`/${orgSlug}`);
      router.refresh();
    });
  };

  const skip = () => {
    if (pending) return;
    startTransition(async () => {
      const result = await dismissOrganizationOnboarding();
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      router.push(`/${orgSlug}`);
      router.refresh();
    });
  };

  const addTeam = () => {
    if (pending || teamName.trim().length < 2) return;
    startTransition(async () => {
      const result = await createOnboardingTeam(teamName);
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
      router.refresh();
    });
  };

  const addInvite = () => {
    if (pending) return;
    startTransition(async () => {
      const result = await createOnboardingInvite({
        role: inviteRole,
        maxUses,
        expiresInDays,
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
    if (!file) return;
    const formData = new FormData();
    formData.append("logo", file);
    setUploading(true);
    try {
      const result = await uploadOnboardingLogo(formData);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setLogoUrl(result.url);
      toast.success("لوگو بارگذاری شد.");
      router.refresh();
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const stepTitle = STEPS[step].title;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 py-6">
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
            <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight">
              راه‌اندازی سازمان
            </h1>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {name || "سازمان جدید"} · قدم {step + 1} از {STEPS.length}:{" "}
              {stepTitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={skip}
          disabled={pending}
          className="rounded-lg border px-3 py-1.5 text-[11px] text-muted-foreground transition hover:bg-muted disabled:opacity-50"
        >
          بعداً
        </button>
      </header>

      <nav
        aria-label="مراحل راه‌اندازی"
        className="flex items-center gap-1 overflow-x-auto rounded-xl border bg-muted/30 p-1"
      >
        {STEPS.map((item, index) => {
          const selected = index === step;
          const done = index < step;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setStep(index)}
              aria-current={selected ? "step" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[10px] font-medium transition-colors",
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
        {step === 0 ? (
          <div className="space-y-4">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <Building2Icon className="size-4 text-primary" />
                شرکت شما چه نام دارد؟
              </h2>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                این اطلاعات در صفحه سازمان و پروفایل شرکت استفاده می‌شود و
                بعداً از تنظیمات سازمان قابل ویرایش است.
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
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">حوزه فعالیت</span>
                <select
                  value={industry}
                  onChange={(event) => setIndustry(event.target.value)}
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="">انتخاب کنید</option>
                  {ORG_INDUSTRIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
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

            <label className="block space-y-1 text-xs">
              <span className="text-muted-foreground">توضیح کوتاه شرکت</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="چه کاری انجام می‌دهید و تیم‌تان چند نفر است؟"
                className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm leading-6 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                  <SparklesIcon className="size-4 text-primary" />
                  چه بخش‌هایی لازم دارید؟
                </h2>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                  فقط بخش‌های انتخابی در منو و داشبورد نمایش داده می‌شوند. هر زمان
                  لازم شد می‌توانید از تنظیمات سازمان روشن یا خاموش کنید.
                </p>
              </div>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] tabular-nums text-muted-foreground">
                {enabledCount} از {ORG_MODULES.length} فعال
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {ORG_MODULES.map((module) => {
                const Icon = MODULE_ICONS[module.key];
                const enabled = modules[module.key];
                return (
                  <button
                    key={module.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleModule(module.key)}
                    className={cn(
                      "flex items-start gap-2.5 rounded-xl border p-3 text-start transition",
                      enabled
                        ? "border-primary/50 bg-primary/5"
                        : "border-border bg-background hover:bg-muted/40",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        enabled
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-semibold">
                        {module.label}
                      </span>
                      <span className="mt-0.5 block text-[9px] leading-4 text-muted-foreground">
                        {module.description}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "flex size-4.5 shrink-0 items-center justify-center rounded-full border",
                        enabled
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40 text-transparent",
                      )}
                    >
                      <CheckIcon className="size-3" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 text-[10px]">
              <button
                type="button"
                onClick={() =>
                  setModules(
                    ORG_MODULES.reduce(
                      (acc, module) => ({ ...acc, [module.key]: true }),
                      {} as OrgModules,
                    ),
                  )
                }
                className="rounded-lg border px-2 py-1 transition hover:bg-muted"
              >
                فعال‌کردن همه
              </button>
              <button
                type="button"
                onClick={() =>
                  setModules(
                    ORG_MODULES.reduce(
                      (acc, module) => ({ ...acc, [module.key]: false }),
                      {} as OrgModules,
                    ),
                  )
                }
                className="rounded-lg border px-2 py-1 transition hover:bg-muted"
              >
                خاموش‌کردن همه
              </button>
            </div>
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
                لوگو و رنگ پشت آن در نوار کناری و سربرگ نمایش داده می‌شود.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/20 p-3">
              <span
                className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-background"
                style={
                  logoBackground && logoBackground !== "#f4f4f5"
                    ? { backgroundColor: logoBackground }
                    : undefined
                }
              >
                <Image
                  src={logoUrl || "/logo/logo.png"}
                  alt=""
                  width={48}
                  height={48}
                  unoptimized
                  className="size-11 object-contain"
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium">پیش‌نمایش لوگو</p>
                <p className="mt-0.5 text-[9px] text-muted-foreground">
                  بدون لوگو، نشان پیش‌فرض پورتال نمایش داده می‌شود.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] transition hover:bg-muted">
                {uploading ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <UploadIcon className="size-3.5" />
                )}
                بارگذاری لوگو
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="sr-only"
                  onChange={uploadLogo}
                  disabled={uploading}
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-muted-foreground">زیرعنوان سازمان</span>
              <Input
                value={tagline}
                onChange={(event) => setTagline(event.target.value)}
                maxLength={120}
                placeholder="پورتال خدمات کارکنان"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">
                  یا نشانی لوگو
                </span>
                <Input
                  value={logoUrl}
                  onChange={(event) => setLogoUrl(event.target.value)}
                  dir="ltr"
                  maxLength={500}
                  placeholder="https://… یا /logo/logo.png"
                  className="text-left"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">رنگ پشت لوگو</span>
                <input
                  type="color"
                  value={logoBackground}
                  onChange={(event) => setLogoBackground(event.target.value)}
                  className="h-8 w-full cursor-pointer rounded-lg border border-input bg-transparent p-1"
                />
              </label>
            </div>
            <p className="text-[9px] text-muted-foreground">
              برای شفاف‌بودن، رنگ را روی #f4f4f5 بگذارید.
            </p>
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
                الان می‌توانید تیم‌های اصلی را بسازید و یک لینک دعوت برای
                همکاران بسازید. ساخت حساب با رمز و ویرایش تیم‌ها بعداً از بخش
                «اعضا» و «دسترسی‌ها» انجام می‌شود.
              </p>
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
                هر نفری که این لینک را باز کند و وارد شود، عضو سازمان می‌شود.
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
                disabled={pending}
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
                    {typeof window !== "undefined"
                      ? new URL(inviteUrl, window.location.origin).toString()
                      : inviteUrl}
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

            <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-[9px] leading-4 text-muted-foreground">
              ساخت حساب کارمندان با رمز عبور از «مدیریت → کاربران» و مدیریت
              تیم‌ها از «مدیریت → دسترسی‌ها و تیم‌ها» انجام می‌شود.
            </p>
          </div>
        ) : null}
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

        {step < STEPS.length - 1 ? (
          <Button
            type="button"
            size="sm"
            onClick={() => setStep((current) => current + 1)}
            disabled={pending || (step === 0 && name.trim().length < 2)}
            className="gap-1"
          >
            مرحله بعد
            <ChevronLeftIcon className="size-3.5" />
          </Button>
        ) : (
          <Button
            type="button"
            onClick={finish}
            disabled={pending || name.trim().length < 2}
            className="gap-1.5"
          >
            {pending ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <ArrowLeftIcon className="size-4" />
            )}
            پایان و ورود به سازمان
          </Button>
        )}
      </footer>
    </div>
  );
}
