import {
  CalendarDaysIcon,
  TrendingUpIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import KpiCard from "../daily/KPICard";
import { formatToman } from "@/components/shared/persian-calendar";
import { LunchReport } from "@/lib/data/admin-report";
import { WorkingDaysType } from "@/lib/admin/lunch/types";

export default function LunchKPI({
  report,
  workingDays,
  averageCost,
}: {
  report: LunchReport;
  workingDays: WorkingDaysType["workingDays"];
  averageCost: number;
}) {
  return (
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
  );
}
