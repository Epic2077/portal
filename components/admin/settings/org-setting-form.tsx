import { Input } from "@/components/ui/input";
import { AdminForm } from "../admin-form";
import { updateOrganizationBranding } from "@/app/[org]/admin/settings/actions";
import { OrgSettingsData } from "@/lib/data/admin-org-settings";
import { ORG_INDUSTRIES } from "@/lib/org/modules";

interface OrgSettingFormProps {
  org: OrgSettingsData;
}

export default function OrgSettingForm({ org }: OrgSettingFormProps) {
  return (
    <AdminForm
      action={updateOrganizationBranding}
      submitLabel="ذخیره تنظیمات"
      className="space-y-4 rounded-xl border bg-card p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">نام سازمان *</span>
          <Input
            name="name"
            required
            minLength={2}
            maxLength={120}
            defaultValue={org.name}
          />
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
        <span className="text-muted-foreground">یا نشانی لوگو (اختیاری)</span>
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
  );
}
