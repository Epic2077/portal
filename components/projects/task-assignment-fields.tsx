import { UsersIcon } from "lucide-react";

import type {
  ProjectPersonPreview,
  ProjectTeamOption,
} from "@/lib/projects/types";

export function TaskAssignmentFields({
  people,
  teams,
  userIds = [],
  departmentIds = [],
  compact = false,
}: {
  people: ProjectPersonPreview[];
  teams: ProjectTeamOption[];
  userIds?: string[];
  departmentIds?: string[];
  compact?: boolean;
}) {
  const selectedCount = userIds.length + departmentIds.length;

  return (
    <div className="space-y-1">
      <input type="hidden" name="assignment_mode" value="managed" />
      <details className="rounded-lg border bg-muted/10">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2 py-1.5 text-[10px] text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
          <UsersIcon className="size-3" />
          <span className="flex-1">مسئول‌ها و تیم‌ها</span>
          <span className="rounded-full bg-muted px-1.5 text-[9px]">
            {selectedCount}
          </span>
        </summary>
        <div
          className={`space-y-2 border-t p-2 ${compact ? "max-h-36" : "max-h-52"} overflow-y-auto`}
        >
          <fieldset>
            <legend className="mb-1 text-[9px] font-medium text-muted-foreground">
              افراد
            </legend>
            {people.length === 0 ? (
              <p className="text-[9px] text-muted-foreground">
                فردی برای انتخاب وجود ندارد.
              </p>
            ) : (
              <div className="grid gap-1 sm:grid-cols-2">
                {people.map((person) => (
                  <label
                    key={person.id}
                    className="flex min-w-0 cursor-pointer items-center gap-1.5 rounded px-1 py-1 text-[10px] hover:bg-muted/70"
                  >
                    <input
                      type="checkbox"
                      name="assigned_user_ids"
                      value={person.id}
                      defaultChecked={userIds.includes(person.id)}
                      className="size-3 shrink-0 accent-primary"
                    />
                    <span className="truncate">{person.fullName}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          {teams.length > 0 ? (
            <fieldset className="border-t pt-2">
              <legend className="mb-1 text-[9px] font-medium text-muted-foreground">
                تیم‌ها
              </legend>
              <div className="grid gap-1 sm:grid-cols-2">
                {teams.map((team) => (
                  <label
                    key={team.id}
                    className="flex min-w-0 cursor-pointer items-center gap-1.5 rounded px-1 py-1 text-[10px] hover:bg-muted/70"
                  >
                    <input
                      type="checkbox"
                      name="assigned_department_ids"
                      value={team.id}
                      defaultChecked={departmentIds.includes(team.id)}
                      className="size-3 shrink-0 accent-primary"
                    />
                    <span className="min-w-0 flex-1 truncate">{team.name}</span>
                    <span className="text-[9px] text-muted-foreground">
                      {team.memberCount}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <p className="text-[9px] text-muted-foreground">
            فقط اعضای همین پروژه قابل انتخاب هستند.
          </p>
        </div>
      </details>
    </div>
  );
}
