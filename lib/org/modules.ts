/**
 * Client-safe organization module catalogue.
 *
 * Modules are product toggles (a company without lunch hides the lunch area),
 * separate from capabilities, which stay the authorization layer. A missing
 * `settings.modules` key means "enabled" so every existing org keeps everything.
 */

export const ORG_MODULES = [
  {
    key: "lunch",
    label: "ناهار",
    description: "منوی هفتگی، رزرو ناهار، مهمان‌ها و گزارش هزینه غذا",
  },
  {
    key: "services",
    label: "سرویس‌های رفاهی",
    description: "قهوه، چای و سفارش‌های رفاهی کارکنان",
  },
  {
    key: "config",
    label: "کانفیگ V2Ray",
    description: "اشتراک اینترنت کارکنان و پنل مدیریت کانفیگ",
  },
  {
    key: "forms",
    label: "فرم‌ها و درخواست‌ها",
    description: "درخواست داخلی، امضای دیجیتال و گردش تأیید",
  },
  {
    key: "projects",
    label: "کار و پروژه‌ها",
    description: "پروژه‌ها، برد کانبان، کارهای من و تحلیل روزانه",
  },
  {
    key: "board",
    label: "برد سازمان",
    description: "پیام‌ها، اطلاعیه‌ها و رویدادهای سازمان",
  },
  {
    key: "directory",
    label: "فهرست همکاران",
    description: "شماره تماس، واحد سازمانی و اطلاعات همکاران",
  },
] as const;

export type OrgModuleKey = (typeof ORG_MODULES)[number]["key"];

export const ORG_MODULE_KEYS: OrgModuleKey[] = ORG_MODULES.map(
  (module) => module.key,
);

export type OrgModules = Record<OrgModuleKey, boolean>;

export const DEFAULT_ORG_MODULES: OrgModules = {
  lunch: true,
  services: true,
  config: true,
  forms: true,
  projects: true,
  board: true,
  directory: true,
};

export function isOrgModuleKey(value: unknown): value is OrgModuleKey {
  return ORG_MODULE_KEYS.includes(value as OrgModuleKey);
}

/** Reads `settings.modules`, defaulting every missing key to enabled. */
export function readOrgModules(settings: unknown): OrgModules {
  const modules: OrgModules = { ...DEFAULT_ORG_MODULES };

  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return modules;
  }

  const raw = (settings as Record<string, unknown>).modules;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return modules;
  }

  for (const key of ORG_MODULE_KEYS) {
    const value = (raw as Record<string, unknown>)[key];
    if (typeof value === "boolean") {
      modules[key] = value;
    }
  }

  return modules;
}

export function isOrgModuleEnabled(
  settings: unknown,
  key: OrgModuleKey,
): boolean {
  return readOrgModules(settings)[key];
}

export const ORG_INDUSTRIES = [
  "فناوری اطلاعات و نرم‌افزار",
  "تولید و صنعت",
  "بازرگانی و پخش",
  "خرده‌فروشی و فروشگاه",
  "خدمات و مشاوره",
  "ساختمان و عمران",
  "درمان و سلامت",
  "آموزش",
  "مالی و بیمه",
  "رسانه و تبلیغات",
  "سایر",
] as const;

export type OrgIndustry = (typeof ORG_INDUSTRIES)[number];

/** Company profile fields stored next to the branding in `organizations.settings`. */
export type OrgProfile = {
  website: string | null;
  industry: string | null;
  description: string | null;
  onboardedAt: string | null;
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function readOrgProfile(settings: unknown): OrgProfile {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return {
      website: null,
      industry: null,
      description: null,
      onboardedAt: null,
    };
  }

  const record = settings as Record<string, unknown>;
  return {
    website: text(record.website),
    industry: text(record.industry),
    description: text(record.description),
    onboardedAt: text(record.onboarded_at),
  };
}

export type OrgHome = "board" | "tabs";

/** Where members land when they open the org root. */
export function readOrgHome(settings: unknown): OrgHome {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return "board";
  }
  const record = settings as Record<string, unknown>;
  return record.home === "tabs" ? "tabs" : "board";
}
