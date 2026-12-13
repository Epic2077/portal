import { Input } from "@/components/ui/input";
import { AdminForm } from "../admin-form";
import {
  resetOrgLogo,
  uploadOrgLogo,
} from "@/app/[org]/admin/settings/actions";
import { OrgSettingsData } from "@/lib/data/admin-org-settings";

interface LogoUploadProps {
  org: OrgSettingsData;
}

export default function LogoUpload({ org }: LogoUploadProps) {
  return (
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
          PNG، JPG، WebP یا SVG تا ۵۱۲ کیلوبایت. با بارگذاری تازه، فایل قبلی از
          فضای ذخیره‌سازی پاک می‌شود.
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
  );
}
