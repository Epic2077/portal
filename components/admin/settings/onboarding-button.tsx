import { OrgSettingsData } from "@/lib/data/admin-org-settings";
import Link from "next/link";

interface OnboardingButtonProps {
  org: OrgSettingsData;
}

export default function OnboardingButton({ org }: OnboardingButtonProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-[11px]">
      <span className="text-muted-foreground">
        راه‌اندازی سازمان کامل نشده است؛ با پرسشنامه، امکانات و اطلاعات شرکت را
        یک‌جا تنظیم کنید.
      </span>
      <Link
        href={`/${org.slug}/onboarding`}
        className="rounded-lg bg-primary px-2.5 py-1 text-[10px] font-medium text-primary-foreground transition hover:bg-primary/80"
      >
        تکمیل راه‌اندازی
      </Link>
    </div>
  );
}
