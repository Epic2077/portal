import "./print.css";

/** Print routes sit outside the org shell so no sidebar or header is printed. */
export default function PrintLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="print-root">{children}</div>;
}
