import { BarChart3Icon, ChevronDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** Collapsed-by-default counters, so dashboards open on the work itself. */
export function StatsDisclosure({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details
      className={cn(
        "group overflow-hidden rounded-2xl border bg-card",
        className,
      )}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-xs font-semibold [&::-webkit-details-marker]:hidden">
        <BarChart3Icon className="size-3.5 text-muted-foreground" />
        <span>خلاصه وضعیت</span>
        <ChevronDownIcon className="ms-auto size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t p-2 sm:p-3">{children}</div>
    </details>
  );
}
