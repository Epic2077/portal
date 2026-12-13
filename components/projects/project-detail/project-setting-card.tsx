import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Input } from "@/components/ui/input";
import { setProjectArchived, updateProject } from "@/lib/projects/actions";
import { ProjectDetail } from "@/lib/projects/types";
import { ArchiveIcon, ArchiveRestoreIcon } from "lucide-react";

export function ProjectSettingsCard({ detail }: { detail: ProjectDetail }) {
  if (!detail.canManage) return null;

  return (
    <section className="rounded-xl border bg-card p-3">
      <h2 className="text-xs font-semibold">تنظیمات پروژه</h2>
      <AdminForm
        action={updateProject}
        submitLabel="ذخیره تغییرات"
        className="mt-2 space-y-2"
      >
        <input type="hidden" name="id" value={detail.project.id} />
        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span>نام پروژه</span>
          <Input
            name="name"
            defaultValue={detail.project.name}
            maxLength={120}
            required
            className="h-8"
          />
        </label>
        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span>توضیح</span>
          <textarea
            name="description"
            rows={2}
            maxLength={2000}
            defaultValue={detail.project.description ?? ""}
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-xs leading-5 outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span>رنگ</span>
            <input
              type="color"
              name="color"
              defaultValue={detail.project.color}
              className="h-8 w-full cursor-pointer rounded-lg border border-input bg-transparent"
            />
          </label>
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span>آیکون</span>
            <Input
              name="icon"
              defaultValue={detail.project.icon}
              maxLength={16}
              className="h-8"
            />
          </label>
        </div>
      </AdminForm>

      <div className="mt-3 border-t pt-3">
        <AdminForm
          action={setProjectArchived}
          hideSubmit
          className="flex items-center justify-between gap-2"
        >
          <input type="hidden" name="id" value={detail.project.id} />
          <input
            type="hidden"
            name="archived"
            value={detail.project.status === "archived" ? "false" : "true"}
          />
          <p className="text-[10px] text-muted-foreground">
            {detail.project.status === "archived"
              ? "پروژه در بایگانی است."
              : "بایگانی پروژه را از فهرست فعال پنهان می‌کند."}
          </p>
          <ConfirmSubmit
            message={
              detail.project.status === "archived"
                ? "پروژه از بایگانی خارج شود؟"
                : "پروژه بایگانی شود؟"
            }
            variant="outline"
          >
            <span className="inline-flex items-center gap-1">
              {detail.project.status === "archived" ? (
                <ArchiveRestoreIcon className="size-3" />
              ) : (
                <ArchiveIcon className="size-3" />
              )}
              {detail.project.status === "archived"
                ? "خروج از بایگانی"
                : "بایگانی"}
            </span>
          </ConfirmSubmit>
        </AdminForm>
      </div>
    </section>
  );
}
