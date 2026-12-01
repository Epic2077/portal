import { CalendarClockIcon, CalendarPlusIcon, StarIcon } from "lucide-react";

import {
  deleteOrgEvent,
  saveOrgEvent,
  setMainOrgEvent,
} from "@/app/[org]/admin/events/actions";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { ShamsiDatePicker } from "@/components/shared/shamsi-date-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminEventsData, AdminOrgEvent } from "@/lib/data/admin-events";
import { cn } from "@/lib/utils";

function formatEventDate(iso: string): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(iso));
}

/** Tehran wall-clock parts for <input type="date"> / <input type="time">. */
function tehranInputParts(iso: string): { date: string; time: string } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  );

  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour === "24" ? "00" : parts.hour}:${parts.minute}`,
  };
}

function EventFields({
  todayIso,
  event,
}: {
  todayIso: string;
  event?: AdminOrgEvent;
}) {
  const parts = event
    ? tehranInputParts(event.startsAt)
    : { date: todayIso, time: "" };

  return (
    <>
      <Input
        name="title"
        placeholder="عنوان رویداد"
        maxLength={120}
        defaultValue={event?.title ?? ""}
        required
      />
      <textarea
        name="description"
        rows={2}
        maxLength={4000}
        placeholder="توضیح کوتاه (اختیاری)"
        defaultValue={event?.description ?? ""}
        className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <ShamsiDatePicker name="event_date" defaultIso={parts.date} />
        <label className="space-y-1 text-[11px] text-muted-foreground">
          <span>ساعت (تهران)</span>
          <Input
            type="time"
            name="event_time"
            defaultValue={parts.time}
            required
          />
        </label>
      </div>
    </>
  );
}

function EventRow({
  event,
  todayIso,
}: {
  event: AdminOrgEvent;
  todayIso: string;
}) {
  return (
    <article
      className={cn(
        "rounded-xl border bg-card p-4",
        event.isMain && "border-primary/40 bg-primary/5",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            {event.isMain ? (
              <StarIcon className="size-3.5 shrink-0 fill-primary text-primary" />
            ) : null}
            {event.title}
          </h3>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {formatEventDate(event.startsAt)}
            {event.isPast ? " · برگزار شده" : " · پیش رو"}
          </p>
          {event.description ? (
            <p className="mt-2 whitespace-pre-line text-xs leading-6 text-foreground/90">
              {event.description}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!event.isMain ? (
            <AdminForm
              action={setMainOrgEvent}
              hideSubmit
              className="inline-flex"
            >
              <input type="hidden" name="id" value={event.id} />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-[11px]"
              >
                <StarIcon className="size-3" />
                رویداد اصلی
              </Button>
            </AdminForm>
          ) : (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
              رویداد اصلی
            </span>
          )}

          <AdminForm action={deleteOrgEvent} hideSubmit className="inline-flex">
            <input type="hidden" name="id" value={event.id} />
            <ConfirmSubmit message="این رویداد حذف شود؟">حذف</ConfirmSubmit>
          </AdminForm>
        </div>
      </div>

      <details className="mt-3 rounded-lg border bg-muted/20 p-3">
        <summary className="cursor-pointer text-[11px] font-medium text-muted-foreground">
          ویرایش رویداد
        </summary>
        <AdminForm
          action={saveOrgEvent}
          submitLabel="ذخیره تغییرات"
          className="mt-3 space-y-2"
        >
          <input type="hidden" name="id" value={event.id} />
          <EventFields event={event} todayIso={todayIso} />
        </AdminForm>
      </details>
    </article>
  );
}

export default function EventsView({
  data,
  todayIso,
}: {
  data: AdminEventsData;
  todayIso: string;
}) {
  return (
    <div className="space-y-6">
      <header className="border-b pb-4">
        <h1 className="text-lg font-bold tracking-tight">مدیریت رویدادها</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          رویداد اصلی با شمارش معکوس روی برد سازمان نمایش داده می‌شود؛ بقیه
          رویدادهای پیش رو زیر آن فهرست می‌شوند.
        </p>
      </header>

      {!data.available ? (
        <div className="rounded-xl border border-dashed bg-muted/20 p-6 text-sm">
          <p className="font-medium">جدول رویدادها هنوز ساخته نشده است.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            مهاجرت <code>20261130130000_org_events.sql</code> را اعمال کنید.
          </p>
        </div>
      ) : (
        <>
          <section className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex items-center gap-2">
              <CalendarPlusIcon className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">رویداد جدید</h2>
            </div>
            <AdminForm
              action={saveOrgEvent}
              submitLabel="افزودن رویداد"
              className="space-y-2"
            >
              <EventFields todayIso={todayIso} />
            </AdminForm>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <CalendarClockIcon className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">
                رویدادها ({data.events.length})
              </h2>
            </div>

            {data.events.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
                هنوز رویدادی ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-3">
                {data.events.map((event) => (
                  <EventRow key={event.id} event={event} todayIso={todayIso} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
