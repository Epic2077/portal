"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

const UNITS = ["روز", "ساعت", "دقیقه", "ثانیه"] as const;

function persianDigits(value: number, pad = 2): string {
  return new Intl.NumberFormat("fa-IR", {
    minimumIntegerDigits: pad,
    useGrouping: false,
  }).format(value);
}

function countdownParts(target: number, now: number) {
  const diff = target - now;
  const total = Math.max(0, Math.floor(diff / 1000));
  return {
    done: diff <= 0,
    values: [
      Math.floor(total / 86400),
      Math.floor((total % 86400) / 3600),
      Math.floor((total % 3600) / 60),
      total % 60,
    ],
  };
}

/**
 * Live countdown to an event start. Renders placeholders on the server and on
 * the first client paint, then ticks once per second — so hydration stays
 * byte-identical.
 */
export function EventCountdown({
  startsAt,
  compact = false,
}: {
  startsAt: string;
  compact?: boolean;
}) {
  const target = Date.parse(startsAt);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const state = now === null ? null : countdownParts(target, now);

  if (state?.done) {
    return (
      <p className="text-xs font-medium text-muted-foreground">
        این رویداد برگزار شده است.
      </p>
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-4 gap-2",
        compact ? "max-w-72" : "max-w-md",
      )}
      role="timer"
      aria-live="off"
    >
      {UNITS.map((label, index) => (
        <div
          key={label}
          className={cn(
            "rounded-lg border bg-background/70 text-center",
            compact ? "px-1.5 py-1" : "px-2 py-2",
          )}
        >
          <span
            className={cn(
              "block font-bold tabular-nums",
              compact ? "text-sm" : "text-xl",
            )}
          >
            {state === null
              ? "--"
              : persianDigits(state.values[index], index === 0 ? 1 : 2)}
          </span>
          <span className="block text-[10px] text-muted-foreground">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}
