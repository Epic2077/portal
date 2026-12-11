import { ORG_BOARD_TAG_LABELS, OrgBoardTag } from "@/lib/org/tags";
import { cn } from "cn";

const TAG_STYLES: Record<OrgBoardTag, string> = {
  urgent: "border-red-500/30 bg-red-500/10 text-red-700",
  new: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
  manager: "border-primary/30 bg-primary/10 text-primary",
  ceo: "border-primary/30 bg-primary/10 text-primary",
  admin: "border-border bg-muted text-foreground",
  owner: "border-amber-500/30 bg-amber-500/10 text-amber-700",
  employee: "border-border bg-muted text-muted-foreground",
};

export default function TagBadge({ tag }: { tag: OrgBoardTag }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium",
        TAG_STYLES[tag],
      )}
    >
      {ORG_BOARD_TAG_LABELS[tag]}
    </span>
  );
}
