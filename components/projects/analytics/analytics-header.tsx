import { ProjectActivityAnalyticsData } from "@/lib/projects/types";
import { TargetIcon } from "lucide-react";
import Link from "next/link";
interface AnalyticsHeaderProps {
  data: ProjectActivityAnalyticsData;
  orgSlug: string;
}

export default function AnalyticsHeader({
  data,
  orgSlug,
}: AnalyticsHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <TargetIcon className="size-5 text-primary" />
          تحلیل کارها
        </h1>
        <p className="mt-1 text-[10px] text-muted-foreground sm:text-xs">
          {data.filters.period === "daily"
            ? "گزارش روزانه منابع انسانی: زمان هر پروژه و کار، وضعیت ستون و مهلت‌های ازدست‌رفته."
            : "روزنگار خودکار هر نفر: کارهای انجام‌شده، گفتگوها و زمان ثبت‌شده در بازه انتخابی."}
        </p>
      </div>
      <Link
        href={`/${orgSlug}/projects`}
        className="text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        بازگشت به پروژه‌ها
      </Link>
    </header>
  );
}
