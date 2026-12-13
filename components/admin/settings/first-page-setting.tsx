import { OrgSettingsData } from "@/lib/data/admin-org-settings";
import { AdminForm } from "../admin-form";
import { updateOrganizationGeneral } from "@/app/[org]/admin/settings/actions";

interface FirstPageSettingProps {
  org: OrgSettingsData;
}

export default function FirstPageSetting({ org }: FirstPageSettingProps) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div>
        <h2 className="text-sm font-semibold">تنظیمات عمومی</h2>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          صفحه‌ای که اعضا با بازکردن نشانی سازمان می‌بینند. هر دو گزینه همیشه در
          دسترس‌اند؛ این تنظیم فقط انتخاب اولیه است.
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
              <span className="block text-[11px] font-medium">برد سازمان</span>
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
  );
}
