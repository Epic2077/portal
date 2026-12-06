import type { HrDailyReport, ProjectTaskStatus } from "@/lib/projects/types";

const numberFormatter = new Intl.NumberFormat("fa-IR");
const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});
const timeFormatter = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Tehran",
});
const dateTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

function formatWorkTime(seconds: number): string {
  const totalMinutes = Math.max(0, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return `${numberFormatter.format(hours)} ساعت و ${numberFormatter.format(minutes)} دقیقه`;
  }
  if (hours > 0) return `${numberFormatter.format(hours)} ساعت`;
  if (minutes > 0) return `${numberFormatter.format(minutes)} دقیقه`;
  return "—";
}

const STATUS_LABELS: Record<ProjectTaskStatus, string> = {
  todo: "انجام نشده",
  doing: "در حال انجام",
  done: "انجام شد",
};

/** A4 print body for the daily HR report. */
export function HrDailyPrintSection({ hr }: { hr: HrDailyReport }) {
  return (
    <>
      <section className="sheet-section">
        <h2 className="sheet-section-title">جمع‌بندی روز</h2>
        <dl className="sheet-meta">
          <div>
            <dt>زمان کار:</dt>
            <dd>{formatWorkTime(hr.totals.seconds)}</dd>
          </div>
          <div>
            <dt>کار انجام‌شده:</dt>
            <dd>{numberFormatter.format(hr.totals.completed)}</dd>
          </div>
          <div>
            <dt>در حال انجام:</dt>
            <dd>{numberFormatter.format(hr.totals.inProgress)}</dd>
          </div>
          <div>
            <dt>مهلت ازدست‌رفته:</dt>
            <dd>{numberFormatter.format(hr.totals.missed)}</dd>
          </div>
          <div>
            <dt>افراد:</dt>
            <dd>{numberFormatter.format(hr.totals.people)}</dd>
          </div>
          <div>
            <dt>پروژه:</dt>
            <dd>{numberFormatter.format(hr.totals.projects)}</dd>
          </div>
        </dl>
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">زمان به تفکیک پروژه</h2>
        {hr.projectTotals.length === 0 ? (
          <p>در این روز زمانی ثبت نشده است.</p>
        ) : (
          <table className="sheet-table jobs-report-table">
            <thead>
              <tr>
                <th>پروژه</th>
                <th>زمان</th>
                <th>سهم</th>
              </tr>
            </thead>
            <tbody>
              {hr.projectTotals.map((project) => (
                <tr key={project.projectId ?? "none"}>
                  <td>
                    <strong>{project.projectName}</strong>
                  </td>
                  <td>{formatWorkTime(project.seconds)}</td>
                  <td>
                    {numberFormatter.format(
                      hr.totals.seconds > 0
                        ? Math.round(
                            (project.seconds / hr.totals.seconds) * 100,
                          )
                        : 0,
                    )}
                    ٪
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">گزارش روزانه افراد</h2>
        {hr.people.length === 0 ? (
          <p>برای این روز گزارشی ثبت نشده است.</p>
        ) : (
          <table className="sheet-table jobs-report-table">
            <thead>
              <tr>
                <th>عضو</th>
                <th>تیم</th>
                <th>زمان کار</th>
                <th>انجام‌شده</th>
                <th>در حال انجام</th>
                <th>مهلت ازدست‌رفته</th>
              </tr>
            </thead>
            <tbody>
              {hr.people.map((person) => (
                <tr key={person.id}>
                  <td>
                    <strong>{person.fullName}</strong>
                  </td>
                  <td>{person.department ?? "—"}</td>
                  <td>{formatWorkTime(person.totalSeconds)}</td>
                  <td>{numberFormatter.format(person.completedCount)}</td>
                  <td>{numberFormatter.format(person.inProgressCount)}</td>
                  <td>
                    {person.missedDeadlines.length > 0
                      ? numberFormatter.format(person.missedDeadlines.length)
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">کارها، ستون و وضعیت</h2>
        {hr.people.every((person) => person.tasks.length === 0) ? (
          <p>کاری برای این روز ثبت نشده است.</p>
        ) : (
          <table className="sheet-table jobs-report-table">
            <thead>
              <tr>
                <th>عضو</th>
                <th>پروژه و کار</th>
                <th>ستون</th>
                <th>وضعیت</th>
                <th>شروع / پایان / ایجاد</th>
                <th>مهلت</th>
                <th>زمان</th>
              </tr>
            </thead>
            <tbody>
              {hr.people.flatMap((person) =>
                person.tasks.map((task) => (
                  <tr key={`${person.id}-${task.taskId}`}>
                    <td>{person.fullName}</td>
                    <td>
                      {task.projectName}
                      <br />
                      <strong>{task.title}</strong>
                    </td>
                    <td>{task.columnName}</td>
                    <td>
                      {task.overdue ? "انجام نشد (مهلت گذشته)" : STATUS_LABELS[task.status]}
                      {task.completedToday ? " · در این روز تکمیل شد" : ""}
                    </td>
                    <td>
                      {task.status === "done" || task.completedToday ? (
                        <>
                          شروع:{" "}
                          {task.startedAt
                            ? timeFormatter.format(new Date(task.startedAt))
                            : "—"}
                          <br />
                          پایان:{" "}
                          {task.finishedAt
                            ? task.completedToday
                              ? timeFormatter.format(
                                  new Date(task.finishedAt),
                                )
                              : dateTimeFormatter.format(
                                  new Date(task.finishedAt),
                                )
                            : "—"}
                        </>
                      ) : (
                        <>
                          ایجاد:{" "}
                          {task.createdAt
                            ? dateFormatter.format(new Date(task.createdAt))
                            : "—"}
                          <br />
                          زمان صرف‌شده: {formatWorkTime(task.seconds)}
                        </>
                      )}
                    </td>
                    <td>
                      {task.dueDate
                        ? dateFormatter.format(
                            new Date(`${task.dueDate}T12:00:00Z`),
                          )
                        : "بدون مهلت"}
                      {task.dueTime ? ` · ${task.dueTime.slice(0, 5)}` : ""}
                    </td>
                    <td>
                      {task.seconds > 0 ? formatWorkTime(task.seconds) : "—"}
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        )}
      </section>

      {hr.totals.missed > 0 ? (
        <section className="sheet-section">
          <h2 className="sheet-section-title">مهلت‌های ازدست‌رفته</h2>
          <table className="sheet-table jobs-report-table">
            <thead>
              <tr>
                <th>عضو</th>
                <th>کار</th>
                <th>پروژه</th>
                <th>ستون</th>
                <th>مهلت</th>
                <th>تأخیر</th>
              </tr>
            </thead>
            <tbody>
              {hr.people.flatMap((person) =>
                person.missedDeadlines.map((task) => (
                  <tr key={`${person.id}-missed-${task.taskId}`}>
                    <td>{person.fullName}</td>
                    <td>
                      <strong>{task.title}</strong>
                    </td>
                    <td>{task.projectName}</td>
                    <td>{task.columnName}</td>
                    <td>
                      {dateFormatter.format(
                        new Date(`${task.dueDate}T12:00:00Z`),
                      )}
                    </td>
                    <td>{numberFormatter.format(task.daysLate)} روز</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </section>
      ) : null}
    </>
  );
}
