import { cn } from "cn";

export default function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground sm:text-[11px]">
          {label}
        </span>
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-lg sm:size-7",
            tone,
          )}
        >
          {icon}
        </span>
      </div>
      <p className="mt-1 text-xl font-bold tabular-nums sm:mt-2 sm:text-2xl">
        {value}
      </p>
      <p className="mt-0.5 hidden text-[10px] text-muted-foreground sm:block">
        {hint}
      </p>
    </div>
  );
}
