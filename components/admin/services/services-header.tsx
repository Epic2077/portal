import {
  getPersianMonthYearTitle,
  shiftPersianMonth,
} from "@/components/shared/persian-calendar";
import { orgBasePath } from "@/lib/auth/org-path";
import { ServicesReport } from "@/lib/data/admin-services";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

export default async function ServicesHeader({
  report,
  year,
  month,
}: {
  report: ServicesReport;
  year: number;
  month: number;
}) {
  const base = await orgBasePath();

  const prev = shiftPersianMonth(year, month, -1);
  const next = shiftPersianMonth(year, month, 1);
  const departmentQuery = report.department
    ? `&d=${encodeURIComponent(report.department)}`
    : "";

  return (
    <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-lg font-bold tracking-tight">گزارش سرویس‌ها</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          تعداد سفارش و هزینه سرویس‌های رفاهی (قهوه، چای و …) در هر ماه.
          {report.scope !== "all" ? " (فقط اطلاعات تیم شما)" : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {report.scope === "all" && report.departments.length > 0 ? (
          <form method="get" className="flex items-center gap-1.5 text-xs">
            <input type="hidden" name="y" value={year} />
            <input type="hidden" name="m" value={month} />
            <select
              name="d"
              defaultValue={report.department ?? ""}
              className="h-8 rounded-md border bg-background px-2 text-xs"
              aria-label="واحد سازمانی"
            >
              <option value="">همه واحدها</option>
              {report.departments.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-8 rounded-md border px-2 hover:bg-muted"
            >
              فیلتر
            </button>
          </form>
        ) : null}

        <div className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-xs">
          <Link
            href={`${base}/admin/services?y=${prev.year}&m=${prev.month}${departmentQuery}`}
            className="rounded-md p-1 hover:bg-muted"
            aria-label="ماه قبل"
          >
            <ChevronRightIcon className="size-4" />
          </Link>
          <span className="font-semibold tabular-nums">
            {getPersianMonthYearTitle(year, month)}
          </span>
          <Link
            href={`${base}/admin/services?y=${next.year}&m=${next.month}${departmentQuery}`}
            className="rounded-md p-1 hover:bg-muted"
            aria-label="ماه بعد"
          >
            <ChevronLeftIcon className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
