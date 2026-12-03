"use client";

import { useEffect, useRef, useState } from "react";

import {
  formatLongPersianDate,
  getPersianDaysInMonth,
  getPersianPartsFromIso,
  getWeekdayIndexFromIso,
  toIsoServiceDate,
} from "@/components/shared/persian-calendar";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const PERSIAN_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * Date picker that offers the Persian (Shamsi) calendar and the Gregorian one.
 *
 * The browser has no native Jalali input, so the Shamsi mode is three selects
 * (day / month / year) converted with the shared calendar helpers. Both modes
 * write the same hidden ISO value, so server actions stay unchanged.
 */
export function ShamsiDatePicker({
  name,
  defaultIso,
  label = "تاریخ",
  allowEmpty = false,
  onValueChange,
}: {
  name: string;
  /** Gregorian ISO date (YYYY-MM-DD), usually today's Tehran date. */
  defaultIso: string;
  label?: string;
  /** Optional fields start unset and can be cleared back to unset. */
  allowEmpty?: boolean;
  /** Mirrors the hidden ISO value so dynamic forms can serialise it. */
  onValueChange?: (iso: string) => void;
}) {
  const [iso, setIso] = useState(allowEmpty ? "" : defaultIso);
  const [mode, setMode] = useState<"shamsi" | "gregorian">("shamsi");
  const onValueChangeRef = useRef(onValueChange);

  useEffect(() => {
    onValueChangeRef.current = onValueChange;
  });

  useEffect(() => {
    onValueChangeRef.current?.(iso);
  }, [iso]);

  const { year, month, day } = getPersianPartsFromIso(
    iso || defaultIso,
  );
  const daysInMonth = getPersianDaysInMonth(year, month);
  const weekdayIndex = getWeekdayIndexFromIso(iso || defaultIso);

  const years = Array.from({ length: 12 }, (_, index) => year - 3 + index);

  function update(next: { year?: number; month?: number; day?: number }) {
    const nextYear = next.year ?? year;
    const nextMonth = next.month ?? month;
    const maxDay = getPersianDaysInMonth(nextYear, nextMonth);
    const nextDay = Math.min(next.day ?? day, maxDay);
    setIso(toIsoServiceDate(nextYear, nextMonth, nextDay));
  }

  if (allowEmpty && !iso) {
    return (
      <div className="space-y-1.5">
        <span className="text-[11px] text-muted-foreground">{label}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIso(defaultIso)}
            className="h-8 rounded-lg border border-dashed border-input px-3 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-foreground"
          >
            انتخاب تاریخ
          </button>
          <span className="text-[11px] text-muted-foreground">
            بدون تاریخ
          </span>
        </div>
        <input type="hidden" name={name} value="" />
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">{label}</span>
        <div className="flex items-center gap-1.5">
          {allowEmpty && iso ? (
            <button
              type="button"
              onClick={() => setIso("")}
              className="rounded-md px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              حذف تاریخ
            </button>
          ) : null}
          <div className="flex overflow-hidden rounded-md border text-[10px]">
            <button
            type="button"
            onClick={() => setMode("shamsi")}
            className={cn(
              "px-2 py-0.5 transition-colors",
              mode === "shamsi"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted",
            )}
            aria-pressed={mode === "shamsi"}
          >
            شمسی
          </button>
          <button
            type="button"
            onClick={() => setMode("gregorian")}
            className={cn(
              "px-2 py-0.5 transition-colors",
              mode === "gregorian"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted",
            )}
            aria-pressed={mode === "gregorian"}
          >
            میلادی
          </button>
          </div>
        </div>
      </div>

      {mode === "shamsi" ? (
        <div className="grid grid-cols-3 gap-2">
          <label className="space-y-1">
            <span className="sr-only">روز</span>
            <select
              value={day}
              onChange={(event) => update({ day: Number(event.target.value) })}
              className={selectClass}
              aria-label="روز"
            >
              {Array.from({ length: daysInMonth }, (_, index) => index + 1).map(
                (value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ),
              )}
            </select>
          </label>

          <label className="space-y-1">
            <span className="sr-only">ماه</span>
            <select
              value={month}
              onChange={(event) =>
                update({ month: Number(event.target.value) })
              }
              className={selectClass}
              aria-label="ماه"
            >
              {PERSIAN_MONTHS.map((title, index) => (
                <option key={title} value={index + 1}>
                  {title}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="sr-only">سال</span>
            <select
              value={year}
              onChange={(event) => update({ year: Number(event.target.value) })}
              className={selectClass}
              aria-label="سال"
            >
              {years.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <Input
          type="date"
          value={iso}
          onChange={(event) => {
            if (event.target.value) setIso(event.target.value);
          }}
          aria-label={label}
        />
      )}

      <p className="text-[11px] text-muted-foreground">
        {formatLongPersianDate(year, month, day, weekdayIndex)}
        <span className="mx-1 text-muted-foreground/60">·</span>
        <span className="tabular-nums">{iso}</span>
      </p>

      <input type="hidden" name={name} value={iso} />
    </div>
  );
}
