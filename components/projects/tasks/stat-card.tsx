import { cn } from "cn";

export default function StatCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border bg-card p-2.5 sm:gap-3 sm:p-3">
      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-lg sm:size-8",
          tone,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-base font-bold tabular-nums sm:text-lg">
          {value}
        </span>
        <span className="block truncate text-[9px] text-muted-foreground sm:text-[10px]">
          {label}
        </span>
      </span>
    </div>
  );
}
