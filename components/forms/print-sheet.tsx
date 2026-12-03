import {
  FORM_EVENT_LABELS,
  FORM_STATUS_LABELS,
  FORM_TARGET_ROLE_LABELS,
  formatFormValue,
  type FormSubmissionDetail,
} from "@/lib/forms/types";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

const dateOnlyFormatter = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});

function formatDate(iso: string | null): string {
  return iso ? dateFormatter.format(new Date(iso)) : "—";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
}

function SignatureBlock({
  title,
  name,
  data,
  date,
  note,
}: {
  title: string;
  name: string | null;
  data: string | null;
  date: string | null;
  note: string | null;
}) {
  return (
    <div className="sheet-signature">
      <span className="sheet-signature-title">{title}</span>
      {name && data ? (
        <>
          <div className="sheet-signature-image">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={data} alt={`امضای ${name}`} />
          </div>
          <span className="sheet-signature-name">{name}</span>
          <span className="sheet-signature-date">{formatDate(date)}</span>
          {note ? (
            <span className="sheet-signature-note">{note}</span>
          ) : null}
        </>
      ) : (
        <div className="sheet-signature-empty">بدون امضا</div>
      )}
    </div>
  );
}

export function FormPrintSheet({
  detail,
  org,
  printedAt,
}: {
  detail: FormSubmissionDetail;
  org: {
    name: string;
    logoUrl: string | null;
    logoBackground: string | null;
    tagline: string | null;
  };
  printedAt: string;
}) {
  const images = detail.files.filter((file) =>
    file.mimeType.startsWith("image/"),
  );
  const otherFiles = detail.files.filter(
    (file) => !file.mimeType.startsWith("image/"),
  );

  return (
    <article className="print-sheet">
      {/* Faint centered watermark; fixed positioning repeats it on every page. */}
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
          <strong>فرم درخواست سازمانی</strong>
          <span>{detail.formTitle}</span>
          <span>
            شماره: <span dir="ltr">{detail.id.slice(0, 8)}</span>
          </span>
          <span>
            تاریخ ثبت: {dateOnlyFormatter.format(new Date(detail.createdAt))}
          </span>
        </div>
      </header>

      <section className="sheet-section">
        <div className="sheet-subject">{detail.subject}</div>
        <dl className="sheet-meta">
          <div>
            <dt>درخواست‌دهنده:</dt>
            <dd>{detail.requesterName}</dd>
          </div>
          <div>
            <dt>واحد:</dt>
            <dd>{detail.requesterDepartmentName ?? "—"}</dd>
          </div>
          <div>
            <dt>نوع فرم:</dt>
            <dd>{detail.formTitle}</dd>
          </div>
          <div>
            <dt>مقصد ارجاع:</dt>
            <dd>{FORM_TARGET_ROLE_LABELS[detail.targetRole]}</dd>
          </div>
          <div>
            <dt>وضعیت:</dt>
            <dd>{FORM_STATUS_LABELS[detail.status]}</dd>
          </div>
          <div>
            <dt>مدیر تیم:</dt>
            <dd>{detail.managerName ?? "—"}</dd>
          </div>
        </dl>
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">پاسخ‌های فرم</h2>
        <table className="sheet-table">
          <tbody>
            {detail.fields.map((field) => (
              <tr key={field.key}>
                <th scope="row">{field.label}</th>
                <td>{formatFormValue(field, detail.data[field.key])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">
          پیوست‌ها ({detail.files.length})
        </h2>

        {detail.files.length === 0 ? (
          <p style={{ fontSize: "9pt", color: "#64707b" }}>
            پیوستی برای این درخواست ثبت نشده است.
          </p>
        ) : (
          <>
            {images.length > 0 ? (
              <div className="sheet-attachments">
                {images.map((file) => (
                  <figure key={file.id} className="sheet-attachment">
                    <figcaption className="sheet-attachment-name">
                      {file.fileName} · {formatBytes(file.sizeBytes)}
                    </figcaption>
                    {file.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={file.url} alt={file.fileName} />
                    ) : (
                      <span style={{ fontSize: "9pt", color: "#9ca3af" }}>
                        تصویر در دسترس نیست.
                      </span>
                    )}
                  </figure>
                ))}
              </div>
            ) : null}

            {otherFiles.length > 0 ? (
              <ul className="sheet-attachment-list">
                {otherFiles.map((file) => (
                  <li key={file.id}>
                    {file.fileName} · {file.mimeType} ·{" "}
                    {formatBytes(file.sizeBytes)}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">سوابق گردش کار</h2>
        <table className="sheet-table">
          <thead>
            <tr>
              <th scope="col">رویداد</th>
              <th scope="col">انجام‌دهنده</th>
              <th scope="col">تاریخ</th>
              <th scope="col">توضیح</th>
            </tr>
          </thead>
          <tbody>
            {detail.events.map((event) => (
              <tr key={event.id}>
                <td>{FORM_EVENT_LABELS[event.action]}</td>
                <td>{event.actorName ?? "سامانه"}</td>
                <td>{formatDate(event.createdAt)}</td>
                <td>{event.note ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="sheet-section">
        <h2 className="sheet-section-title">امضاها</h2>
        <div className="sheet-signatures">
          <SignatureBlock
            title="درخواست‌دهنده"
            name={detail.requesterSignatureName}
            data={detail.requesterSignatureData}
            date={detail.createdAt}
            note={null}
          />
          <SignatureBlock
            title="مدیر تیم"
            name={detail.managerSignatureName}
            data={detail.managerSignatureData}
            date={detail.managerDecidedAt}
            note={detail.managerNote}
          />
          <SignatureBlock
            title="تصمیم نهایی"
            name={detail.reviewerSignatureName}
            data={detail.reviewerSignatureData}
            date={detail.reviewedAt}
            note={detail.reviewerNote}
          />
        </div>
      </section>

      <footer className="sheet-footer">
        <span>
          شناسه فرم: <span dir="ltr">{detail.id}</span>
        </span>
        <span>چاپ: {printedAt}</span>
        <span>سامانه پورتال سازمانی</span>
      </footer>
    </article>
  );
}
