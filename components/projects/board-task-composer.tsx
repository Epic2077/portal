"use client";

import { useState } from "react";
import { Loader2Icon, PlusIcon, XIcon } from "lucide-react";
import { toast } from "sonner";

import { ShamsiDatePicker } from "@/components/shared/shamsi-date-picker";
import { TaskAssignmentFields } from "@/components/projects/task-assignment-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createProjectTask } from "@/lib/projects/actions";
import {
  PROJECT_PRIORITIES,
  PROJECT_PRIORITY_LABELS,
  type ProjectPersonPreview,
  type ProjectColumn,
  type ProjectTeamOption,
} from "@/lib/projects/types";

const selectClass =
  "h-7 w-full rounded-lg border border-input bg-transparent px-1.5 text-[10px] outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const textareaClass =
  "w-full rounded-lg border border-input bg-transparent px-2 py-1.5 text-[10px] leading-5 outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** Inline composer opened from a Kanban column. */
export function BoardTaskComposer({
  projectId,
  column,
  people,
  teams,
  defaultAssigneeId,
  todayIso,
  workflowAvailable,
  onClose,
}: {
  projectId: string;
  column: ProjectColumn;
  people: ProjectPersonPreview[];
  teams: ProjectTeamOption[];
  /** Empty when the viewer can see the project but is not assignable. */
  defaultAssigneeId: string;
  todayIso: string;
  workflowAvailable: boolean;
  onClose?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [version, setVersion] = useState(0);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Capture before awaiting; React clears currentTarget after the handler.
    const form = event.currentTarget;
    const formData = new FormData(form);

    setPending(true);
    setError(null);

    const result = await createProjectTask(undefined, formData);

    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }

    toast.success(result?.ok ?? "کار جدید اضافه شد.");
    setVersion((current) => current + 1);
    onClose?.();
  }

  return (
    <div className="rounded-xl border bg-card p-1.5 shadow-xs">
      <form key={version} onSubmit={handleSubmit} className="space-y-1.5">
        <input type="hidden" name="project_id" value={projectId} />
        <input type="hidden" name="status" value={column.status} />
        {workflowAvailable ? (
          <input type="hidden" name="column_id" value={column.id} />
        ) : null}

        <Input
          name="title"
          required
          autoFocus
          maxLength={200}
          placeholder="عنوان کار…"
          className="h-7 text-[11px]"
        />

        <div className="grid grid-cols-2 gap-1.5">
          <select
            name="priority"
            defaultValue="normal"
            className={selectClass}
            aria-label="اولویت"
          >
            {PROJECT_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PROJECT_PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
          <span className="flex items-center truncate rounded-lg border px-2 text-[10px] text-muted-foreground">
            {column.name}
          </span>
        </div>

        <details className="rounded-lg border bg-muted/10">
          <summary className="cursor-pointer list-none px-2 py-1 text-[9px] text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            توضیح، مسئول‌ها و مهلت
          </summary>
          <div className="space-y-1.5 border-t p-1.5">
            {workflowAvailable ? (
              <TaskAssignmentFields
                people={people}
                teams={teams}
                userIds={defaultAssigneeId ? [defaultAssigneeId] : []}
                compact
              />
            ) : (
              <select
                name="assignee_id"
                defaultValue={defaultAssigneeId}
                className={selectClass}
                aria-label="مسئول"
              >
                <option value="">بدون مسئول</option>
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.fullName}
                  </option>
                ))}
              </select>
            )}
            <textarea
              name="description"
              rows={2}
              maxLength={4000}
              placeholder="توضیح کار (اختیاری)"
              className={textareaClass}
            />
            <ShamsiDatePicker
              name="due_date"
              label="مهلت انجام"
              defaultIso={todayIso}
              allowEmpty
            />
            {workflowAvailable ? (
              <label className="flex items-center gap-2 text-[9px] text-muted-foreground">
                <span>ساعت مهلت</span>
                <input
                  type="time"
                  name="due_time"
                  className={selectClass}
                  aria-label="ساعت مهلت"
                />
              </label>
            ) : null}
          </div>
        </details>

        {error ? (
          <p className="text-[9px] text-destructive">{error}</p>
        ) : null}

        <div className="flex items-center gap-1">
          <Button
            type="submit"
            size="sm"
            disabled={pending}
            className="h-7 flex-1 gap-1 text-[10px]"
          >
            {pending ? (
              <Loader2Icon className="size-3 animate-spin" />
            ) : (
              <PlusIcon className="size-3" />
            )}
            افزودن
          </Button>
          {onClose ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 gap-1 text-[10px]"
              onClick={onClose}
            >
              <XIcon className="size-3" />
              انصراف
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
