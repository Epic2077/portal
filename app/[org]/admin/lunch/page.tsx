import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  BarChart3Icon,
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ListChecksIcon,
  TrendingUpIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";

import DailyView from "@/components/admin/daily/DailyView";
import {
  formatToman,
  getPersianMonthYearTitle,
  getTodayPersianParts,
  shiftPersianMonth,
} from "@/components/shared/persian-calendar";
import { getMyAccess } from "@/lib/auth/permissions";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { orgBasePath } from "@/lib/auth/org-path";
import { getLunchReport } from "@/lib/data/admin-report";
import { cn } from "@/lib/utils";
import { requireOrgModule } from "@/lib/org/current";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function parseMonth(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^([1-9]|1[0-2])$/.test(value)) {
    return undefined;
  }
  return Number(value);
}

function parseYear(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^1[34]\d{2}$/.test(value)) {
    return undefined;
  }
  return Number(value);
}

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

function LunchTabs({
  base,
  active,
  showReport,
  showDaily,
}: {
  base: string;
  active: "report" | "daily";
  showReport: boolean;
  showDaily: boolean;
}) {
  const tabs = [
    ...(showReport
      ? [
          {
            id: "report" as const,
            label: "گزارش ماهانه",
            href: `${base}/admin`,
            icon: BarChart3Icon,
          },
        ]
      : []),
    ...(showDaily
      ? [
          {
            id: "daily" as const,
            label: "لیست روز و رزرو",
            href: `${base}/admin/lunch?view=daily`,
            icon: ListChecksIcon,
          },
        ]
      : []),
  ];

  if (tabs.length < 2) {
    return null;
  }

  return (
    <nav
      role="tablist"
      aria-label="ناهار"
      className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-xl border bg-muted/30 p-1"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const selected = active === tab.id;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            role="tab"
            aria-selected={selected}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-medium transition-colors",
              selected
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

async function ReportView({ searchParams }: { searchParams: SearchParams }) {
  await connection();

  const params = await searchParams;
  const base = await orgBasePath();
  const today = getTodayPersianParts();
  const year = parseYear(params.y) ?? today.year;
  const month = parseMonth(params.m) ?? today.month;
  const department = typeof params.d === "string" ? params.d : null;

  const report = await getLunchReport({ year, month, department });
  const prev = shiftPersianMonth(year, month, -1);
  const next = shiftPersianMonth(year, month, 1);
  const departmentQuery = report.department
    ? `&d=${encodeURIComponent(report.department)}`
    : "";

  const averageCost =
    report.totalReservations > 0
      ? Math.round(report.totalCost / report.totalReservations)
      : 0;
  const workingDays = report.perDay.filter((day) => !day.isFriday);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight">
            گزارش ماهانه ناهار
          </h1>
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<CalendarDaysIcon className="size-4" />}
          label="کل رزروها"
          value={`${report.totalReservations} وعده`}
          hint={`${workingDays.length} روز کاری در ماه`}
        />
        <KpiCard
          icon={<UsersIcon className="size-4" />}
          label="کارمندان رزروکننده"
          value={`${report.distinctEmployees} نفر`}
          hint={`از ${report.activeProfiles} پروفایل فعال`}
        />
        <KpiCard
          icon={<WalletIcon className="size-4" />}
          label="جمع هزینه"
          value={formatToman(report.totalCost)}
          hint="مجموع مبلغ ثبت‌شده در رزروها"
        />
        <KpiCard
          icon={<TrendingUpIcon className="size-4" />}
          label="میانگین هر وعده"
          value={formatToman(averageCost)}
          hint="بر اساس قیمت زمان رزرو"
        />
      </div>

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
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-start font-medium">تاریخ</th>
                <th className="px-4 py-2 text-start font-medium">غذا</th>
                <th className="px-4 py-2 text-start font-medium">تعداد</th>
                <th className="px-4 py-2 text-start font-medium">هزینه</th>
              </tr>
            </thead>
            <tbody>
              {workingDays.map((day) => (
                <tr
                  key={day.isoDate}
                  className="border-t last:border-b-0 odd:bg-background even:bg-muted/20"
                >
                  <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                    {day.weekdayName} {day.dayOfMonth}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {day.dish ?? "—"}
                  </td>
                  <td className="px-4 py-2 tabular-nums">
                    <span
                      className={
                        day.reservedCount > 0
                          ? "font-semibold text-emerald-600"
                          : "text-muted-foreground/60"
                      }
                    >
                      {day.reservedCount}
                    </span>
                  </td>
                  <td className="px-4 py-2 tabular-nums text-muted-foreground">
                    {day.cost > 0 ? formatToman(day.cost) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
            <table className="w-full min-w-[560px] text-sm">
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

function KpiCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <p className="text-xs">{label}</p>
      </div>
      <p className="mt-2 text-xl font-bold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-12 animate-pulse rounded-lg bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="h-72 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

function DailySkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-12 animate-pulse rounded-lg bg-muted" />
      <div className="h-8 w-2/3 animate-pulse rounded-lg bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
