import { Badge } from "@/components/ui/badge";
import {
  FORM_STATUS_LABELS,
  FORM_STATUS_TONES,
  type FormStatus,
} from "@/lib/forms/types";
import { cn } from "@/lib/utils";

export function FormStatusBadge({
  status,
  className,
}: {
  status: FormStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn("h-auto px-2 py-0.5 text-[10px]", FORM_STATUS_TONES[status], className)}
    >
      {FORM_STATUS_LABELS[status]}
    </Badge>
  );
}
