import {
  CalendarDaysIcon,
  PackageIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";
import KpiCard from "../daily/KPICard";
import { ServicesReport } from "@/lib/data/admin-services";
import { formatToman } from "@/components/shared/persian-calendar";

export default function ServicesKPI({ report }: { report: ServicesReport }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        icon={<PackageIcon className="size-4" />}
        label="مجموع سفارش‌ها"
        value={`${report.totalQuantity} مورد`}
        hint={`${report.services.filter((service) => service.isActive).length} سرویس فعال`}
      />
      <KpiCard
        icon={<UsersIcon className="size-4" />}
        label="سفارش‌دهندگان"
        value={`${report.distinctEmployees} نفر`}
        hint="کارکنانی که این ماه سفارش داده‌اند"
      />
      <KpiCard
        icon={<WalletIcon className="size-4" />}
        label="جمع هزینه"
        value={formatToman(report.totalCost)}
        hint="مجموع مبلغ ثبت‌شده سفارش‌ها"
      />
      <KpiCard
        icon={<CalendarDaysIcon className="size-4" />}
        label="سفارش‌های امروز"
        value={`${report.todayQuantity} مورد`}
        hint="ثبت‌شده برای امروز"
      />
    </div>
  );
}
