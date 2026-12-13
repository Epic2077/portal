import { OrgSettingsData } from "@/lib/data/admin-org-settings";
import Link from "next/link";

interface OrgAccessProps {
  canManageAccess: boolean;
  org: OrgSettingsData;
}

export default function OrgAccess({ canManageAccess, org }: OrgAccessProps) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div>
        <h2 className="text-sm font-semibold">نقش‌ها و دسترسی‌ها</h2>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          این صفحه بخش‌های سازمان (امکانات) را روشن و خاموش می‌کند؛ تعیین اینکه
          هر نقش، تیم یا فرد به چه بخشی دسترسی دارد در «کاربران و دسترسی» انجام
          می‌شود.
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
          مدیریت دسترسی‌ها در اختیار مالک سازمان است؛ برای تغییر آن با مالک تماس
          بگیرید.
        </p>
      )}
    </section>
  );
}
