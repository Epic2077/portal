import { PhoneIcon } from "lucide-react";

export default function PhoneLink({ phone }: { phone: string | null }) {
  if (!phone) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <a
      href={`tel:${phone}`}
      dir="ltr"
      className="inline-flex items-center gap-1 text-xs tabular-nums text-primary hover:underline"
    >
      <PhoneIcon className="size-3" />
      {phone}
    </a>
  );
}
