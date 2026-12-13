import { updateOrganizationModules } from "@/app/[org]/admin/settings/actions";
import { ORG_MODULES } from "@/lib/org/modules";
import { SparklesIcon } from "lucide-react";
import Link from "next/link";
import { AdminForm } from "../admin-form";
import { OrgSettingsData } from "@/lib/data/admin-org-settings";

interface OrgFeaturesProps {
  org: OrgSettingsData;
}

export default function OrgFeatures({ org }: OrgFeaturesProps) {
  return (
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
  );
}
