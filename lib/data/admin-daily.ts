import "server-only";

import {
  PERSIAN_WEEKDAYS,
  addDaysToIsoDate,
  formatLongPersianDate,
  getPersianMonthName,
  getPersianPartsFromIso,
  getTodayIsoDate,
  getWeekdayIndexFromIso,
  isBeforeTehranHour,
} from "@/components/shared/persian-calendar";
import { requireCapability } from "@/lib/auth/permissions";
import type { Scope } from "@/lib/auth/scopes";
import { fetchScopedProfiles } from "@/lib/data/profiles";
import { filterVisibleProfiles } from "@/lib/data/scope";
import type { ProfileRole } from "@/lib/supabase/models";
import { createClient } from "@/lib/supabase/server";

export type DailyEmployee = {
  userId: string;
  name: string;
  employeeCode: string | null;
  department: string | null;
  role: ProfileRole;
  reservationId: string | null;
  priceIrt: number | null;
};

export type DailyGuest = {
  id: string;
  name: string;
  note: string | null;
  priceIrt: number | null;
};

export type DailyOption = {
  isoDate: string;
  label: string;
  shortLabel: string;
  weekdayName: string;
  isOpen: boolean;
  canReserve: boolean;
  canAddGuest: boolean;
  dish: string | null;
};

export type DailyList = {
  isoDate: string;
  /** Today in Tehran, so the UI can highlight the current day. */
  todayIso: string;
  label: string;
  weekdayName: string;
  dish: string | null;
  isOpen: boolean;
  /** New reservations are still accepted for this day. */
  canReserve: boolean;
  /** Guest booking keeps its existing date window and open-menu rules. */
  canAddGuest: boolean;
  /** The viewer can select any historical or future date. */
  canSelectAnyDate: boolean;
  /** The viewer can add or cancel reservations for the listed people. */
  canManage: boolean;
  /** Guests stay with the full lunch.manage capability. */
  canManageGuests: boolean;
  scope: Scope;
  priceIrt: number;
  employees: DailyEmployee[];
  guests: DailyGuest[];
  /** Employees with a reservation plus every guest (guests always eat). */
  reserved: number;
  totalCost: number;
  options: DailyOption[];
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value: string | null): value is string {
  if (!value || !ISO_DATE.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === value
  );
}

function persianLabel(isoDate: string): string {
  const parts = getPersianPartsFromIso(isoDate);
  return formatLongPersianDate(
    parts.year,
    parts.month,
    parts.day,
    getWeekdayIndexFromIso(isoDate),
  );
}

/** "4 آذر" — the date part without the weekday. */
function persianShortLabel(isoDate: string): string {
  const parts = getPersianPartsFromIso(isoDate);
  return `${parts.day} ${getPersianMonthName(parts.year, parts.month)}`;
}

/**
 * One day's lunch list plus the days that can still be booked, so the person
 * responsible for lunch can see who is eating and add/remove people.
 */
export async function getDailyList({
  date = null,
}: {
  date?: string | null;
} = {}): Promise<DailyList> {
  const access = await requireCapability("reports.lunch");
  const scope = access.scopes["reports.lunch"];
  const supabase = await createClient();

  const todayIso = getTodayIsoDate();

  const [settingsResult, profiles, weeklyResult] = await Promise.all([
    supabase
      .from("app_settings")
      .select("price_per_day_irt, max_advance_days")
      .eq("id", 1)
      .maybeSingle(),
    fetchScopedProfiles(supabase),
    supabase.from("weekly_menu").select("weekday, main_dish, is_enabled"),
  ]);

  const settings = settingsResult.data;
  const maxAdvance = settings?.max_advance_days ?? 14;
  const priceIrt = settings?.price_per_day_irt ?? 100_000;
  const canSelectAnyDate = access.role === "admin" || access.role === "owner";
  // /admin/daily is the reservation console: anyone who can open it
  // (reports.lunch) may reserve for their scope. Same-day service closes at
  // 11:00 Tehran; guests stay with the full lunch.manage capability.
  const canManage =
    scope !== "none" || access.scopes["lunch.manage"] === "all";
  const canManageGuests = access.scopes["lunch.manage"] === "all";
  const todayBookable = canManage && isBeforeTehranHour(11);
  const windowStart = todayIso;
  const windowEnd = addDaysToIsoDate(todayIso, maxAdvance);
  const requestedDate =
    canSelectAnyDate && isValidIsoDate(date) ? date : null;
  const selectedDate =
    requestedDate ??
    (isValidIsoDate(date) && date >= windowStart && date <= windowEnd
      ? date
      : null);
  const overridesStart =
    selectedDate && selectedDate < windowStart ? selectedDate : windowStart;
  const overridesEnd =
    selectedDate && selectedDate > windowEnd ? selectedDate : windowEnd;

  const overridesResult = await supabase
    .from("menu_overrides")
    .select("service_date, main_dish, is_closed")
    .gte("service_date", overridesStart)
    .lte("service_date", overridesEnd);

  const weeklyDishes = new Map<number, string>();
  for (const row of weeklyResult.data ?? []) {
    if (row.is_enabled) {
      weeklyDishes.set(row.weekday, row.main_dish);
    }
  }

  const overrideByDate = new Map(
    (overridesResult.data ?? []).map((row) => [row.service_date, row]),
  );

  const options: DailyOption[] = [];
  const optionDates = new Set<string>();
  for (let iso = windowStart; iso <= windowEnd; iso = addDaysToIsoDate(iso, 1)) {
    optionDates.add(iso);
  }
  if (selectedDate) optionDates.add(selectedDate);

  for (const iso of [...optionDates].sort()) {
    const weekdayIndex = getWeekdayIndexFromIso(iso);
    const weekdayMeta = PERSIAN_WEEKDAYS[weekdayIndex];
    const override = overrideByDate.get(iso);
    const dish = override?.main_dish ?? weeklyDishes.get(weekdayIndex) ?? null;
    const isOpen =
      !weekdayMeta.isFriday &&
      !override?.is_closed &&
      (Boolean(override) || Boolean(dish));

    options.push({
      isoDate: iso,
      label: persianLabel(iso),
      shortLabel: persianShortLabel(iso),
      weekdayName: weekdayMeta.full,
      isOpen,
      canReserve:
        (isOpen || (canSelectAnyDate && Boolean(override?.is_closed))) &&
        (canSelectAnyDate ||
          iso > todayIso ||
          (iso === todayIso && todayBookable)),
      canAddGuest:
        isOpen &&
        iso >= todayIso &&
        iso <= windowEnd &&
        (iso > todayIso || todayBookable),
      dish,
    });
  }

  const selected =
    options.find((option) => option.isoDate === selectedDate) ??
    options.find((option) => option.isOpen) ??
    options[0];

  const isoDate = selected?.isoDate ?? todayIso;

  const visibleProfiles = filterVisibleProfiles(profiles, access, scope).filter(
    (profile) => profile.is_active,
  );

  const reservationsResult = await supabase
    .from("lunch_reservations")
    .select("id, user_id, price_irt")
    .eq("service_date", isoDate);

  const reservations = reservationsResult.error
    ? []
    : (reservationsResult.data ?? []);
  const byUser = new Map(reservations.map((row) => [row.user_id, row]));

  const guestsResult = await supabase
    .from("lunch_guests")
    .select("id, name, note, price_irt")
    .eq("service_date", isoDate)
    .order("created_at", { ascending: true });

  // Missing table just means the guests migration is not applied yet.
  const guests: DailyGuest[] =
    guestsResult.error?.code === "42P01"
      ? []
      : (guestsResult.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          note: row.note,
          priceIrt: row.price_irt || null,
        }));

  const employees: DailyEmployee[] = visibleProfiles
    .map((profile) => {
      const reservation = byUser.get(profile.id);
      return {
        userId: profile.id,
        name: profile.full_name,
        employeeCode: profile.employee_code,
        department: profile.department,
        role: profile.role,
        reservationId: reservation?.id ?? null,
        priceIrt: reservation?.price_irt ?? null,
      };
    })
    .sort((a, b) => {
      if (Boolean(a.reservationId) !== Boolean(b.reservationId)) {
        return a.reservationId ? -1 : 1;
      }
      return a.name.localeCompare(b.name, "fa");
    });

  const reserved = employees.filter((employee) => employee.reservationId);

  const guestCost = guests.reduce(
    (sum, guest) => sum + (guest.priceIrt ?? priceIrt),
    0,
  );

  return {
    isoDate,
    todayIso,
    label: selected?.label ?? persianLabel(isoDate),
    weekdayName: selected?.weekdayName ?? "",
    dish: selected?.dish ?? null,
    isOpen: selected?.isOpen ?? false,
    canReserve: selected?.canReserve ?? false,
    canAddGuest: selected?.canAddGuest ?? false,
    canSelectAnyDate,
    canManage,
    canManageGuests,
    scope,
    priceIrt,
    employees,
    guests,
    reserved: reserved.length + guests.length,
    totalCost:
      reserved.reduce(
        (sum, employee) => sum + (employee.priceIrt ?? priceIrt),
        0,
      ) + guestCost,
    options,
  };
}
