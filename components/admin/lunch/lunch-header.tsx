import {
  getPersianMonthYearTitle,
  shiftPersianMonth,
} from "@/components/shared/persian-calendar";
import { orgBasePath } from "@/lib/auth/org-path";
import { LunchReport } from "@/lib/data/admin-report";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

interface LunchHeaderProps {
  report: LunchReport;
  year: number;
  month: number;
}

export default async function LunchHeader({
  report,
  year,
  month,
}: LunchHeaderProps) {
  const base = await orgBasePath();

  const prev = shiftPersianMonth(year, month, -1);
  const next = shiftPersianMonth(year, month, 1);
  const departmentQuery = report.department
    ? `&d=${encodeURIComponent(report.department)}`
    : "";
  return (
    <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-lg font-bold tracking-tight">گزارش ماهانه ناهار</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          تعداد رزروها، مشارکت کارکنان و هزینه ماهانه سرویس غذا.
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
            href={`${base}/admin/lunch?y=${prev.year}&m=${prev.month}${departmentQuery}`}
            className="rounded-md p-1 hover:bg-muted"
            aria-label="ماه قبل"
          >
            <ChevronRightIcon className="size-4" />
          </Link>
          <span className="font-semibold tabular-nums">
            {getPersianMonthYearTitle(year, month)}
          </span>
          <Link
            href={`${base}/admin/lunch?y=${next.year}&m=${next.month}${departmentQuery}`}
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
