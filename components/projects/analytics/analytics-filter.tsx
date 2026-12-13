import { ShamsiDatePicker } from "@/components/shared/shamsi-date-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { ProjectActivityAnalyticsData } from "@/lib/projects/types";
import { cn } from "cn";
import { CalendarDaysIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";

interface AnalyticsFilterProps {
  data: ProjectActivityAnalyticsData;
  path: string;
  memberFilterValue: string;
  reportHref: string;
}

export default function AnalyticsFilter({
  data,
  path,
  memberFilterValue,
  reportHref,
}: AnalyticsFilterProps) {
  return (
    <section className="rounded-2xl border bg-card p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold">بازه گزارش</h2>
          <p className="mt-0.5 text-[9px] text-muted-foreground">
            هفته از شنبه تا جمعه محاسبه می‌شود؛ همه زمان‌ها به وقت تهران است.
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-[9px] text-muted-foreground">
          {data.range.label}
        </span>
      </div>

      <form
        method="get"
        action={path}
        className="flex flex-wrap items-end gap-2.5"
      >
        <input type="hidden" name="view" value="analytics" />
        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <CalendarDaysIcon className="size-3" />
            بازه
          </span>
          <select
            name="period"
            key={data.filters.period}
            defaultValue={data.filters.period}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="daily">روزانه</option>
            <option value="weekly">هفتگی</option>
            <option value="monthly">ماهانه</option>
          </select>
        </label>

        <div className="min-w-52 flex-1">
          <ShamsiDatePicker
            key={data.filters.date}
            name="date"
            label="انتخاب تاریخ"
            defaultIso={data.filters.date}
          />
        </div>

        {data.canUseTeamScope || data.canUseAllScope ? (
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span>نمایش</span>
            <select
              name="scope"
              key={data.filters.scope}
              defaultValue={data.filters.scope}
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="me">فعالیت‌های من</option>
              {data.canUseTeamScope ? (
                <option value="team">فعالیت‌های تیم من</option>
              ) : null}
              {data.canUseAllScope ? (
                <option value="all">همه فعالیت‌ها</option>
              ) : null}
            </select>
          </label>
        ) : null}

        {data.visiblePeople.length > 1 ? (
          <label className="space-y-1 text-[10px] text-muted-foreground">
            <span>فرد</span>
            <select
              name="member"
              key={`${data.filters.scope}:${memberFilterValue}`}
              defaultValue={memberFilterValue}
              className="h-8 max-w-52 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="me">گزارش من</option>
              <option value="all">همه افراد</option>
              {data.visiblePeople
                .filter((person) => person.id !== data.viewerId)
                .map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.fullName}
                    {person.department ? ` — ${person.department}` : ""}
                  </option>
                ))}
            </select>
          </label>
        ) : null}

        <Button type="submit" size="sm" className="h-8">
          نمایش گزارش
        </Button>
        <Link
          href={`${path}?${new URLSearchParams({
            view: "analytics",
            period: "daily",
            scope: data.filters.scope,
            member: memberFilterValue,
          }).toString()}`}
          className="pb-1.5 text-[10px] text-muted-foreground hover:text-foreground"
        >
          امروز
        </Link>
        {data.available ? (
          <Link
            href={reportHref}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "h-8 gap-1.5",
            )}
          >
            <PrinterIcon className="size-3.5" />
            چاپ / ذخیره PDF
          </Link>
        ) : null}
      </form>
    </section>
  );
}
