import {
  CalendarDaysIcon,
  DownloadIcon,
  RefreshCwIcon,
  UserPlusIcon,
  UsersIcon,
  UtensilsIcon,
  WalletIcon,
} from "lucide-react";
import { AutoRefresh } from "../auto-refresh";
import { getDailyList } from "@/lib/data/admin-daily";
import { orgBasePath } from "@/lib/auth/org-path";
import { connection } from "next/server";
import Link from "next/link";
import { cn } from "cn";
import KpiCard from "./KPICard";
import { formatToman } from "@/components/shared/persian-calendar";
import { ROLE_LABELS } from "@/lib/auth/roles";
import ReservationAction from "./ReservationFunction";
import { AdminForm } from "../admin-form";
import {
  addDailyGuest,
  removeDailyGuest,
} from "@/app/[org]/admin/daily/actions";
import { ConfirmSubmit } from "../confirm-submit";
import { Input } from "@base-ui/react";
import { ShamsiDatePicker } from "@/components/shared/shamsi-date-picker";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function DailyView({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();

  const params = await searchParams;
  const date = typeof params.d === "string" ? params.d : null;
  const list = await getDailyList({ date });
  const base = await orgBasePath();
  const exportHref = `${base}/admin/daily/export?d=${list.isoDate}`;

  return (
    <div className="space-y-6">
      <AutoRefresh />

      <div className="flex flex-col gap-3 border-b pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight">لیست روز ناهار</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            لیست کارکنان این روز و امکان رزرو یا لغو غذا برای هر نفر.
            {list.scope !== "all" ? " (فقط تیم شما)" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-2.5 py-1.5 text-[11px] text-muted-foreground">
            <RefreshCwIcon className="size-3.5" />
            به‌روزرسانی خودکار هر ۲۰ ثانیه
          </span>
          <a
            href={exportHref}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted"
          >
            <DownloadIcon className="size-3.5" />
            خروجی اکسل
          </a>
        </div>
      </div>

      {list.canSelectAnyDate ? (
        <form
          method="get"
          action={`${base}/admin/lunch`}
          className="flex flex-wrap items-end gap-2 rounded-xl border bg-muted/20 p-3"
        >
          <input type="hidden" name="view" value="daily" />
          <div className="w-full max-w-md">
            <ShamsiDatePicker
              name="d"
              defaultIso={list.isoDate}
              label="انتخاب هر تاریخ برای رزرو کارکنان"
            />
          </div>
          <button
            type="submit"
            className="h-8 rounded-md border border-primary/40 bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/20"
          >
            نمایش روز
          </button>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {list.options.map((option) => {
          const active = option.isoDate === list.isoDate;
          const isToday = option.isoDate === list.todayIso;
          return (
            <Link
              key={option.isoDate}
              href={`${base}/admin/lunch?view=daily&d=${option.isoDate}`}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-[11px] transition",
                active
                  ? "border-primary bg-primary/10 font-semibold text-primary"
                  : option.isOpen
                    ? "hover:bg-muted"
                    : "text-muted-foreground/60 hover:bg-muted",
              )}
            >
              {isToday ? (
                <span className="me-1 rounded bg-emerald-600/10 px-1 py-0.5 text-[10px] font-semibold text-emerald-700">
                  امروز
                </span>
              ) : (
                `${option.weekdayName} `
              )}
              {option.shortLabel}
            </Link>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<UsersIcon className="size-4" />}
          label="رزرو شده"
          value={`${list.reserved} از ${list.employees.length + list.guests.length} نفر`}
          hint={
            list.guests.length
              ? `شامل ${list.guests.length} مهمان`
              : "تعداد افرادی که برای این روز غذا دارند"
          }
        />
        <KpiCard
          icon={<WalletIcon className="size-4" />}
          label="جمع هزینه"
          value={formatToman(list.totalCost)}
          hint={`تعرفه هر وعده ${formatToman(list.priceIrt)}`}
        />
        <KpiCard
          icon={<UtensilsIcon className="size-4" />}
          label="غذای روز"
          value={list.dish ?? "ثبت نشده"}
          hint={list.isOpen ? "روز سرویس" : "این روز سرویس ندارد"}
        />
        <KpiCard
          icon={<CalendarDaysIcon className="size-4" />}
          label="تاریخ"
          value={list.label}
          hint={
            list.canReserve
              ? "قابل رزرو"
              : list.isOpen
                ? "مهلت رزرو تمام شده"
                : "تعطیل یا بسته"
          }
        />
      </div>

      {!list.isOpen ? (
        <div className="rounded-xl border border-dashed bg-amber-500/10 p-4 text-xs text-amber-700">
          {list.canReserve
            ? "این روز در منو به‌عنوان تعطیل ثبت شده است؛ مدیر سیستم و مالک می‌توانند برای کارکنان رزرو دستی ثبت کنند."
            : "برای این روز منو تعریف نشده یا روز تعطیل است؛ رزرو جدید امکان‌پذیر نیست. رزروهای موجود (اگر باشند) قابل لغو هستند."}
        </div>
      ) : null}

      {list.canManage && list.isOpen && !list.canReserve ? (
        <div className="rounded-xl border border-dashed bg-muted/40 p-4 text-xs text-muted-foreground">
          مهلت رزرو این روز گذشته است؛ رزرو جدید برای امروز فقط تا ساعت ۱۱ و از
          فردا به بعد ممکن است. رزروهای موجود همچنان قابل لغو هستند.
        </div>
      ) : null}

      <section className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">لیست کارکنان</h2>
            <p className="text-[11px] text-muted-foreground">
              {list.canManage
                ? "با دکمه رزرو می‌توانید برای هر کارمند غذا ثبت کنید."
                : "این لیست به کارمندان دسترسی شما محدود است."}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-160 text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-start font-medium">نام</th>
                <th className="px-4 py-2 text-start font-medium">وضعیت</th>
                <th className="px-4 py-2 text-start font-medium">کد پرسنلی</th>
                <th className="px-4 py-2 text-start font-medium">
                  واحد سازمانی
                </th>
                <th className="px-4 py-2 text-start font-medium">نقش</th>
                {list.canManage ? (
                  <th className="px-4 py-2 text-start font-medium">عملیات</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {list.employees.map((employee) => (
                <tr
                  key={employee.userId}
                  className="border-t last:border-b-0 odd:bg-background even:bg-muted/20"
                >
                  <td className="px-4 py-2 font-medium">{employee.name}</td>
                  <td className="px-4 py-2">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-medium",
                        employee.reservationId
                          ? "bg-emerald-600/10 text-emerald-700"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {employee.reservationId ? "رزرو شده" : "بدون رزرو"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-xs tabular-nums text-muted-foreground">
                    {employee.employeeCode ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {employee.department ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {ROLE_LABELS[employee.role]}
                  </td>
                  {list.canManage ? (
                    <td className="px-4 py-2">
                      <ReservationAction
                        employee={employee}
                        date={list.isoDate}
                        canReserve={list.canReserve}
                      />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">مهمان‌ها</h2>
            <p className="text-[11px] text-muted-foreground">
              {list.canManageGuests
                ? "افرادی که حساب کاربری ندارند (مهمان، پیمانکار، بازدیدکننده) را برای این روز به لیست اضافه کنید."
                : "مهمان‌های ثبت‌شده برای این روز؛ برای افزودن یا حذف نیاز به دسترسی «لیست روز و رزرو برای دیگران» دارید."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
            <UserPlusIcon className="size-3" />
            {list.guests.length} مهمان
          </span>
        </div>

        {list.guests.length ? (
          <ul className="divide-y text-sm">
            {list.guests.map((guest) => (
              <li
                key={guest.id}
                className="flex flex-wrap items-center gap-2 px-4 py-2"
              >
                <span className="font-medium">{guest.name}</span>
                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                  مهمان
                </span>
                {guest.note ? (
                  <span className="text-[11px] text-muted-foreground">
                    {guest.note}
                  </span>
                ) : null}
                <span className="ms-auto text-xs tabular-nums text-muted-foreground">
                  {formatToman(guest.priceIrt ?? list.priceIrt)}
                </span>
                {list.canManageGuests ? (
                  <AdminForm
                    action={removeDailyGuest}
                    submitSlot={
                      <ConfirmSubmit
                        message={`مهمان «${guest.name}» از لیست این روز حذف شود؟`}
                      >
                        حذف
                      </ConfirmSubmit>
                    }
                  >
                    <input type="hidden" name="id" value={guest.id} />
                  </AdminForm>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-3 text-xs text-muted-foreground">
            مهمانی برای این روز ثبت نشده است.
          </p>
        )}

        {list.canManageGuests ? (
          <div className="border-t p-4">
            {list.canAddGuest ? (
              <AdminForm
                action={addDailyGuest}
                submitLabel="افزودن مهمان"
                className="flex flex-wrap items-end gap-2"
              >
                <input type="hidden" name="date" value={list.isoDate} />
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">نام مهمان *</span>
                  <Input
                    name="name"
                    required
                    maxLength={80}
                    placeholder="مثلاً مهمان واحد فنی"
                    className="h-8 w-56 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">توضیح (اختیاری)</span>
                  <Input
                    name="note"
                    maxLength={80}
                    placeholder="شرکت بازدیدکننده"
                    className="h-8 w-48 text-xs"
                  />
                </label>
              </AdminForm>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                {!list.isOpen
                  ? "برای این روز منو تعریف نشده یا روز تعطیل است؛ افزودن مهمان امکان‌پذیر نیست."
                  : "افزودن مهمان فقط در بازه رزرو عادی و تا ساعت ۱۱ برای امروز ممکن است."}
              </p>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
