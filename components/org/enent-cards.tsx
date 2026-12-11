import { OrgBoardData } from "@/lib/data/org-board";
import { formatEventDate } from "@/lib/format";
import { CalendarClockIcon } from "lucide-react";
import { EventCountdown } from "./event-countdown";

export default function EventCards(data: { data: OrgBoardData["events"] }) {
  return (
    <>
      {data.data.main ? (
        <section className="overflow-hidden rounded-2xl border border-primary/30 bg-linear-to-bl from-primary/15 via-primary/5 to-transparent p-5">
          <div className="flex items-center gap-2 text-[11px] font-medium text-primary">
            <CalendarClockIcon className="size-4" />
            رویداد اصلی سازمان
          </div>
          <h2 className="mt-2 text-xl font-bold leading-8">
            {data.data.main.title}
          </h2>
          {data.data.main.description ? (
            <p className="mt-1 max-w-2xl whitespace-pre-line text-sm leading-6 text-foreground/90">
              {data.data.main.description}
            </p>
          ) : null}
          <p className="mt-2 text-[11px] text-muted-foreground">
            {formatEventDate(data.data.main.startsAt)}
          </p>
          <div className="mt-4">
            <EventCountdown startsAt={data.data.main.startsAt} />
          </div>
        </section>
      ) : null}

      {data.data.others.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">رویدادهای پیش رو</h2>
          <div className="space-y-2">
            {data.data.others.map((event) => (
              <div
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{event.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatEventDate(event.startsAt)}
                  </p>
                </div>
                <EventCountdown startsAt={event.startsAt} compact />
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
