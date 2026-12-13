import { cn } from "cn";
import { BarChart3Icon, ListChecksIcon } from "lucide-react";
import Link from "next/link";

export default function LunchTabs({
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
