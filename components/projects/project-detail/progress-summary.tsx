export default function ProgressSummary({
  done,
  open,
  total,
  members,
}: {
  done: number;
  open: number;
  total: number;
  members: number;
}) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <section className="rounded-xl border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold">پیشرفت</h2>
        <span className="text-[10px] text-muted-foreground">
          {done} از {total} کار · {percent}%
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-emerald-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
        {[
          { label: "باز", value: open },
          { label: "انجام‌شده", value: done },
          { label: "اعضا", value: members },
        ].map((item) => (
          <div key={item.label} className="rounded-lg bg-muted/30 py-1.5">
            <p className="text-sm font-bold tabular-nums">{item.value}</p>
            <p className="text-[9px] text-muted-foreground">{item.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
