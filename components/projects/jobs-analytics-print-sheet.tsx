import {
  PROJECT_ACTIVITY_PERIOD_LABELS,
  PROJECT_ACTIVITY_SCOPE_LABELS,
  type ProjectActivityAnalyticsData,
} from "@/lib/projects/types";
import { groupProjectActivityByPerson } from "@/lib/projects/analytics";
import { HrDailyPrintSection } from "@/components/projects/hr-daily-print-section";

const dateTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) {
    return `${hours.toLocaleString("fa-IR")} ساعت و ${minutes.toLocaleString("fa-IR")} دقیقه`;
  }
  if (minutes > 0) {
    return `${minutes.toLocaleString("fa-IR")} دقیقه`;
  }
  return `${remainder.toLocaleString("fa-IR")} ثانیه`;
}

export function JobsAnalyticsPrintSheet({
  data,
  org,
  printedAt,
}: {
  data: ProjectActivityAnalyticsData;
  org: {
    name: string;
    logoUrl: string | null;
    logoBackground: string | null;
    tagline: string | null;
  };
  printedAt: string;
}) {
  const people = groupProjectActivityByPerson({
    events: data.events,
    timeEntries: data.timeEntries,
    visiblePeople: data.visiblePeople,
    selectedMemberId: data.selectedMemberId,
  });
  const selectedPerson = data.selectedMemberId
    ? data.visiblePeople.find(
        (person) => person.id === data.selectedMemberId,
      ) ?? null
    : null;

  return (
    <article className="print-sheet">
      <div className="sheet-watermark" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={org.logoUrl ?? "/logo/logo.png"} alt="" />
      </div>

      <header className="sheet-header">
        <div className="sheet-brand">
          <span
            className="sheet-logo"
            style={
              org.logoBackground
                ? { backgroundColor: org.logoBackground }
                : undefined
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={org.logoUrl ?? "/logo/logo.png"} alt={org.name} />
          </span>
          <span>
            <span className="sheet-org-name">{org.name}</span>
            {org.tagline ? (
              <span className="sheet-org-tagline">{org.tagline}</span>
            ) : null}
          </span>
        </div>
        <div className="sheet-doc-title">
          <strong>
            {data.filters.period === "daily"
              ? "گزارش روزانه کارها"
              : "گزارش تحلیل کارها"}
          </strong>
          <span>{PROJECT_ACTIVITY_PERIOD_LABELS[data.filters.period]}</span>
          <span>{data.range.label}</span>
        </div>
      </header>

      <section className="sheet-section">
        <h2 className="sheet-section-title">مشخصات گزارش</h2>
        <dl className="sheet-meta">
          <div>
            <dt>دامنه:</dt>
            <dd>{PROJECT_ACTIVITY_SCOPE_LABELS[data.filters.scope]}</dd>
          </div>
          {selectedPerson ? (
            <div>
              <dt>عضو:</dt>
              <dd>{selectedPerson.fullName}</dd>
            </div>
          ) : null}
          {data.hr ? null : (
            <>
              <div>
                <dt>فعالیت:</dt>
                <dd>{data.summary.eventCount.toLocaleString("fa-IR")}</dd>
              </div>
              <div>
                <dt>نظر و پیام:</dt>
                <dd>{data.summary.commentCount.toLocaleString("fa-IR")}</dd>
              </div>
              <div>
                <dt>کار تکمیل‌شده:</dt>
                <dd>{data.summary.completedTaskCount.toLocaleString("fa-IR")}</dd>
              </div>
              <div>
                <dt>پروژه:</dt>
                <dd>{data.summary.projectCount.toLocaleString("fa-IR")}</dd>
              </div>
              <div>
                <dt>زمان ثبت‌شده:</dt>
                <dd>{formatDuration(data.summary.trackedSeconds)}</dd>
              </div>
            </>
          )}
        </dl>
      </section>

      {!data.eventsAvailable || !data.timersAvailable ? (
        <p className="sheet-section jobs-report-warning">
          این گزارش بخشی از داده‌ها را در دسترس ندارد. مهاجرت گزارش فعالیت
          پروژه‌ها باید روی پایگاه داده اعمال شده باشد.
        </p>
      ) : null}

      {data.hr ? (
        <HrDailyPrintSection hr={data.hr} />
      ) : (
        <>
      <section className="sheet-section">
        <h2 className="sheet-section-title">روزنگار اعضا</h2>
        {people.length === 0 ? (
          <p>در این بازه فعالیتی برای اعضا ثبت نشده است.</p>
        ) : (
          <>
            <table className="sheet-table jobs-report-table">
              <thead>
                <tr>
                  <th>عضو</th>
                  <th>تیم</th>
                  <th>کار انجام‌شده</th>
                  <th>رویداد</th>
                  <th>زمان ثبت‌شده</th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <strong>{person.fullName}</strong>
                    </td>
                    <td>{person.department ?? "—"}</td>
                    <td>
                      {person.completedTasks.length.toLocaleString("fa-IR")}
                    </td>
                    <td>{person.eventCount.toLocaleString("fa-IR")}</td>
                    <td>{formatDuration(person.trackedSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {people.some((person) => person.completedTasks.length > 0) ? (
              <>
                <h3
                  className="sheet-section-title"
                  style={{ marginTop: "10px" }}
                >
                  کارهای انجام‌شده
                </h3>
                <table className="sheet-table jobs-report-table">
                  <thead>
                    <tr>
                      <th>عضو</th>
                      <th>پروژه و کار</th>
                      <th>زمان پایان</th>
                      <th>زمان ثبت‌شده</th>
                    </tr>
                  </thead>
                  <tbody>
                    {people.flatMap((person) =>
                      person.completedTasks.map((task) => (
                        <tr key={`${person.id}-${task.eventId}`}>
                          <td>{person.fullName}</td>
                          <td>
                            {task.projectName ?? "پروژه حذف‌شده"}
                            <br />
                            <strong>{task.taskTitle}</strong>
                          </td>
                          <td>
                            {dateTimeFormatter.format(
                              new Date(task.completedAt),
                            )}
                          </td>
                          <td>
                            {task.trackedSeconds > 0
                              ? formatDuration(task.trackedSeconds)
                              : "—"}
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </>
            ) : null}
          </>
        )}
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">رویدادها و به‌روزرسانی‌ها</h2>
        {data.events.length === 0 ? (
          <p>در این بازه رویدادی ثبت نشده است.</p>
        ) : (
          <table className="sheet-table jobs-report-table">
            <thead>
              <tr>
                <th>زمان و ثبت‌کننده</th>
                <th>پروژه و کار</th>
                <th>رویداد و شرح کامل</th>
              </tr>
            </thead>
            <tbody>
              {data.events.map((event) => (
                <tr key={event.id}>
                  <td>
                    <strong>{dateTimeFormatter.format(new Date(event.occurredAt))}</strong>
                    <br />
                    {event.actorName}
                  </td>
                  <td>
                    {event.projectName ?? "پروژه حذف‌شده"}
                    {event.taskTitle ? (
                      <>
                        <br />
                        <strong>{event.taskTitle}</strong>
                      </>
                    ) : null}
                  </td>
                  <td>
                    <strong>{event.action}</strong>
                    {event.details ? (
                      <>
                        <br />
                        {event.details}
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">بازه‌های زمان‌سنج</h2>
        {data.timeEntries.length === 0 ? (
          <p>در این بازه زمان‌سنجی ثبت نشده است.</p>
        ) : (
          <table className="sheet-table jobs-report-table">
            <thead>
              <tr>
                <th>پروژه، کار و توضیح</th>
                <th>ثبت‌کننده</th>
                <th>شروع / پایان</th>
                <th>زمان در بازه</th>
              </tr>
            </thead>
            <tbody>
              {data.timeEntries.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <strong>{entry.projectName ?? "پروژه حذف‌شده"}</strong>
                    <br />
                    {entry.taskTitle}
                    {entry.taskDescription ? (
                      <>
                        <br />
                        {entry.taskDescription}
                      </>
                    ) : null}
                  </td>
                  <td>{entry.actorName}</td>
                  <td>
                    {dateTimeFormatter.format(new Date(entry.startedAt))}
                    <br />
                    {entry.stoppedAt
                      ? dateTimeFormatter.format(new Date(entry.stoppedAt))
                      : "در حال اجرا"}
                  </td>
                  <td>{formatDuration(entry.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
        </>
      )}

      <footer className="sheet-footer">
        <span>
          تهیه‌شده در: {printedAt}
        </span>
        <span>
          مجموع زمان فقط بر اساس هم‌پوشانی با بازه گزارش محاسبه شده است.
        </span>
      </footer>
    </article>
  );
}
