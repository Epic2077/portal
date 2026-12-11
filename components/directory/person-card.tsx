import { ROLE_LABELS } from "@/lib/auth/roles";
import { cn, getInitials } from "@/lib/utils";
import { DirectoryEntry } from "@/lib/data/directory";

import PhoneLink from "./phone-link";
import { Avatar, AvatarFallback } from "../ui/avatar";

export default function PersonCard({
  entry,
  highlight,
}: {
  entry: DirectoryEntry;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border bg-card p-3",
        highlight ? "border-primary/30 bg-primary/5" : "",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Avatar>
          <AvatarFallback>{getInitials(entry.fullName)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{entry.fullName}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {[entry.department, ROLE_LABELS[entry.role]]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      <PhoneLink phone={entry.phone} />
    </div>
  );
}
