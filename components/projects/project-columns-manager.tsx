import { ArrowDownIcon, ArrowUpIcon, Columns3Icon } from "lucide-react";

import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createProjectColumn,
  deleteProjectColumn,
  moveProjectColumn,
  renameProjectColumn,
} from "@/lib/projects/actions";
import {
  PROJECT_TASK_STATUSES,
  PROJECT_TASK_STATUS_LABELS,
  type ProjectDetail,
} from "@/lib/projects/types";

export function ProjectColumnsManager({
  detail,
}: {
  detail: ProjectDetail;
}) {
  if (!detail.canManage || !detail.workflowAvailable) return null;

  return (
    <section className="rounded-xl border bg-card p-3">
      <header className="flex items-center gap-1.5">
        <Columns3Icon className="size-3.5 text-muted-foreground" />
        <h2 className="text-xs font-semibold">ستون‌های گردش کار</h2>
        <span className="ms-auto text-[9px] text-muted-foreground">
          حداکثر ۲۰ ستون
        </span>
      </header>

      <div className="mt-2 space-y-1.5">
        {detail.columns.map((column, index) => (
          <div
            key={column.id}
            className="flex flex-wrap items-center gap-1.5 rounded-lg border p-1.5"
          >
            <AdminForm
              action={renameProjectColumn}
              submitLabel="ذخیره"
              size="sm"
              className="flex min-w-0 flex-1 items-center gap-1.5"
            >
              <input type="hidden" name="column_id" value={column.id} />
              <Input
                name="name"
                defaultValue={column.name}
                maxLength={50}
                required
                aria-label={`نام ستون ${column.name}`}
                className="h-7 min-w-24 flex-1 text-[10px]"
              />
              <span className="hidden shrink-0 text-[9px] text-muted-foreground sm:inline">
                {PROJECT_TASK_STATUS_LABELS[column.status]}
                {column.isDefault ? " · اصلی" : ""}
              </span>
            </AdminForm>

            <AdminForm
              action={moveProjectColumn}
              hideSubmit
              className="inline-flex"
            >
              <input type="hidden" name="column_id" value={column.id} />
              <input type="hidden" name="direction" value="-1" />
              <Button
                type="submit"
                variant="ghost"
                size="icon-xs"
                disabled={index === 0}
                aria-label={`${column.name} ستون قبلی شود`}
              >
                <ArrowUpIcon className="size-3" />
              </Button>
            </AdminForm>

            <AdminForm
              action={moveProjectColumn}
              hideSubmit
              className="inline-flex"
            >
              <input type="hidden" name="column_id" value={column.id} />
              <input type="hidden" name="direction" value="1" />
              <Button
                type="submit"
                variant="ghost"
                size="icon-xs"
                disabled={index === detail.columns.length - 1}
                aria-label={`${column.name} ستون بعدی شود`}
              >
                <ArrowDownIcon className="size-3" />
              </Button>
            </AdminForm>

            {!column.isDefault ? (
              <AdminForm
                action={deleteProjectColumn}
                hideSubmit
                className="inline-flex"
              >
                <input type="hidden" name="column_id" value={column.id} />
                <ConfirmSubmit
                  message={`ستون «${column.name}» حذف شود؟ کارهای آن به ستون اصلی همین وضعیت منتقل می‌شوند.`}
                >
                  حذف
                </ConfirmSubmit>
              </AdminForm>
            ) : null}
          </div>
        ))}
      </div>

      <AdminForm
        action={createProjectColumn}
        submitLabel="افزودن ستون"
        size="sm"
        className="mt-3 grid gap-2 rounded-xl border border-dashed p-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
      >
        <input type="hidden" name="project_id" value={detail.project.id} />
        <Input
          name="name"
          maxLength={50}
          required
          placeholder="مثلاً: بازبینی"
          aria-label="نام ستون جدید"
          className="h-8 text-xs"
        />
        <select
          name="workflow_status"
          defaultValue="doing"
          aria-label="نوع وضعیت ستون"
          className="h-8 rounded-lg border border-input bg-transparent px-2 text-[10px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {PROJECT_TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {PROJECT_TASK_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </AdminForm>
      <p className="mt-1.5 text-[9px] leading-4 text-muted-foreground">
        ستون‌های اضافی یک وضعیت کلی دارند تا گزارش کارهای باز و انجام‌شده دقیق
        بماند.
      </p>
    </section>
  );
}
