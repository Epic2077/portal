import { Suspense } from "react";
import { connection } from "next/server";

import DailyView from "@/components/admin/daily/DailyView";
import {
  formatToman,
  getTodayPersianParts,
} from "@/components/shared/persian-calendar";
import { getMyAccess } from "@/lib/auth/permissions";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { orgBasePath } from "@/lib/auth/org-path";
import { getLunchReport } from "@/lib/data/admin-report";
import { requireOrgModule } from "@/lib/org/current";
import { parseMonth, parseYear } from "@/lib/admin/lunch/format";
import LunchTabs from "@/components/admin/lunch/lunch-tabs";
import LunchHeader from "@/components/admin/lunch/lunch-header";
import LunchKPI from "@/components/admin/lunch/lunch-kpi";
import LunchReportTable from "@/components/admin/lunch/lunch-report-table";
import { DailySkeleton, ReportSkeleton } from "@/components/skeleton/skeletons";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * One lunch tab: the monthly report and the day list (reserve/cancel for
 * others + guests) share this page, switched with `?view=daily`.
 */
export default function AdminLunchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <LunchRoute searchParams={searchParams} />
    </Suspense>
  );
}

async function LunchRoute({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  await requireOrgModule("lunch");

  const [params, base, access] = await Promise.all([
    searchParams,
    orgBasePath(),
    getMyAccess(),
  ]);

  const canReport = access.hasAccess("reports.lunch");
  const canDaily =
    access.hasAccess("reports.lunch") || access.hasAccess("lunch.manage");
  const requested = params.view === "daily" ? "daily" : "report";
  const active: "report" | "daily" =
    requested === "daily" && canDaily
      ? "daily"
      : canReport
        ? "report"
        : "daily";

  return (
    <div className="space-y-5">
      <LunchTabs
        base={base}
        active={active}
        showReport={canReport}
        showDaily={canDaily}
      />
      {active === "daily" ? (
        <Suspense fallback={<DailySkeleton />}>
          <DailyView searchParams={searchParams} />
        </Suspense>
      ) : (
        <ReportView searchParams={searchParams} />
      )}
    </div>
  );
}

async function ReportView({ searchParams }: { searchParams: SearchParams }) {
  await connection();

  const params = await searchParams;
  const today = getTodayPersianParts();
  const year = parseYear(params.y) ?? today.year;
  const month = parseMonth(params.m) ?? today.month;
  const department = typeof params.d === "string" ? params.d : null;

  const report = await getLunchReport({ year, month, department });

  const averageCost =
    report.totalReservations > 0
      ? Math.round(report.totalCost / report.totalReservations)
      : 0;
  const workingDays = report.perDay.filter((day) => !day.isFriday);

  return (
    <div className="space-y-6">
      <LunchHeader month={month} year={year} report={report} />

      <LunchKPI
        averageCost={averageCost}
        report={report}
        workingDays={workingDays}
      />

      {report.totalReservations === 0 ? (
        <div className="rounded-xl border border-dashed bg-muted/30 p-8 text-center text-sm text-muted-foreground">
          در این ماه هنوز رزروی ثبت نشده است.
        </div>
      ) : null}

      <section className="rounded-xl border bg-card">
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">تفکیک روزانه</h2>
          <p className="text-[11px] text-muted-foreground">
            تعداد و هزینه رزروها برای هر روز سرویس.
          </p>
        </div>
        <LunchReportTable workingDays={workingDays} />
      </section>

      <section className="rounded-xl border bg-card">
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">جمع‌بندی کارکنان</h2>
          <p className="text-[11px] text-muted-foreground">
            تعداد روزهای رزروشده و هزینه هر کارمند در این ماه.
          </p>
        </div>

        {report.perEmployee.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            داده‌ای برای نمایش وجود ندارد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-140 text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 text-start font-medium">کارمند</th>
                  <th className="px-4 py-2 text-start font-medium">واحد</th>
                  <th className="px-4 py-2 text-start font-medium">نقش</th>
                  <th className="px-4 py-2 text-start font-medium">روزها</th>
                  <th className="px-4 py-2 text-start font-medium">هزینه</th>
                </tr>
              </thead>
              <tbody>
                {report.perEmployee.map((employee) => (
                  <tr
                    key={employee.userId}
                    className="border-t last:border-b-0 odd:bg-background even:bg-muted/20"
                  >
                    <td className="px-4 py-2 font-medium">{employee.name}</td>
                    <td className="px-4 py-2 text-muted-foreground">
                      {employee.department ?? "—"}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">
                      {ROLE_LABELS[employee.role]}
                    </td>
                    <td className="px-4 py-2 tabular-nums">{employee.days}</td>
                    <td className="px-4 py-2 tabular-nums text-muted-foreground">
                      {formatToman(employee.cost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
