import { formatToman } from "@/components/shared/persian-calendar";
import { WorkingDaysType } from "@/lib/admin/lunch/types";

export default function LunchReportTable({ workingDays }: WorkingDaysType) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-140 text-sm">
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
  );
}
