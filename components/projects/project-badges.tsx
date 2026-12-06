import { Badge } from "@/components/ui/badge";
import {
  PROJECT_PRIORITY_LABELS,
  PROJECT_PRIORITY_TONES,
  PROJECT_TASK_STATUS_LABELS,
  PROJECT_TASK_STATUS_TONES,
  type ProjectPriority,
  type ProjectTaskStatus,
} from "@/lib/projects/types";
import { cn } from "@/lib/utils";

export function TaskStatusBadge({
  status,
  className,
}: {
  status: ProjectTaskStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-auto px-1.5 py-0 text-[9px]",
        PROJECT_TASK_STATUS_TONES[status],
        className,
      )}
    >
      {PROJECT_TASK_STATUS_LABELS[status]}
    </Badge>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: ProjectPriority;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-auto px-1.5 py-0 text-[9px]",
        PROJECT_PRIORITY_TONES[priority],
        className,
      )}
    >
      {PROJECT_PRIORITY_LABELS[priority]}
    </Badge>
  );
}

export function PersonAvatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("");

  return (
    <span
      className={cn(
        "inline-flex size-6 items-center justify-center rounded-full border border-background bg-primary/10 text-[9px] font-semibold text-primary",
        className,
      )}
      title={name}
    >
      {initials || "؟"}
    </span>
  );
}
