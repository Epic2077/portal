import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { addProjectMembers, removeProjectMember } from "@/lib/projects/actions";
import { ProjectDetail } from "@/lib/projects/types";
import { UserPlusIcon, UsersIcon } from "lucide-react";

export default function MembersCard({ detail }: { detail: ProjectDetail }) {
  const directUserIds = new Set(detail.people.map((person) => person.id));
  const teamIds = new Set(detail.teams.map((team) => team.id));
  const availableTeams = detail.formOptions.teams.filter(
    (team) => !teamIds.has(team.id),
  );
  const availablePeople = detail.formOptions.people.filter(
    (person) => !directUserIds.has(person.id),
  );

  return (
    <section className="rounded-xl border bg-card p-3">
      <header className="flex items-center gap-1.5">
        <UsersIcon className="size-3.5 text-muted-foreground" />
        <h2 className="text-xs font-semibold">اعضای پروژه</h2>
        <span className="rounded-full bg-muted px-1.5 text-[9px] text-muted-foreground">
          {detail.project.memberCount}
        </span>
      </header>

      <div className="mt-2 space-y-3">
        <div>
          <h3 className="text-[10px] font-medium text-muted-foreground">
            تیم‌های کامل ({detail.teams.length})
          </h3>
          {detail.teams.length === 0 ? (
            <p className="mt-1 rounded-lg border border-dashed bg-muted/20 px-2 py-2 text-[10px] text-muted-foreground">
              تیمی اضافه نشده است.
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1">
              {detail.teams.map((team) => (
                <li
                  key={team.id}
                  className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
                >
                  <span className="min-w-0 flex-1 truncate text-[11px]">
                    {team.name}
                  </span>
                  <span className="text-[9px] text-muted-foreground">
                    {team.memberCount} نفر
                  </span>
                  {detail.canManage && team.membershipId ? (
                    <AdminForm
                      action={removeProjectMember}
                      hideSubmit
                      className="inline-flex"
                    >
                      <input
                        type="hidden"
                        name="member_id"
                        value={team.membershipId}
                      />
                      <ConfirmSubmit
                        message={`تیم «${team.name}» از پروژه حذف شود؟`}
                      >
                        حذف
                      </ConfirmSubmit>
                    </AdminForm>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-[10px] font-medium text-muted-foreground">
            افراد ({detail.people.length})
          </h3>
          {detail.people.length === 0 ? (
            <p className="mt-1 rounded-lg border border-dashed bg-muted/20 px-2 py-2 text-[10px] text-muted-foreground">
              فردی مستقیماً اضافه نشده است.
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1">
              {detail.people.map((person) => (
                <li
                  key={person.id}
                  className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px]">
                      {person.name}
                    </span>
                    <span className="block text-[9px] text-muted-foreground">
                      {person.department ?? "بدون واحد"}
                    </span>
                  </span>
                  {detail.canManage && person.membershipId ? (
                    <AdminForm
                      action={removeProjectMember}
                      hideSubmit
                      className="inline-flex"
                    >
                      <input
                        type="hidden"
                        name="member_id"
                        value={person.membershipId}
                      />
                      <ConfirmSubmit
                        message={`«${person.name}» از پروژه حذف شود؟`}
                      >
                        حذف
                      </ConfirmSubmit>
                    </AdminForm>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        {detail.canManage ? (
          <details className="rounded-xl border bg-muted/10 p-2.5">
            <summary className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
              <UserPlusIcon className="size-3.5" />
              افزودن عضو
            </summary>
            <div className="mt-2 space-y-3 border-t pt-2">
              <AdminForm
                action={addProjectMembers}
                submitLabel="افزودن تیم"
                className="space-y-1"
              >
                <label className="block text-[10px] text-muted-foreground">
                  کل تیم
                </label>
                <select
                  name="team_ids"
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    انتخاب تیم…
                  </option>
                  {availableTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name} ({team.memberCount} نفر)
                    </option>
                  ))}
                </select>
              </AdminForm>

              <AdminForm
                action={addProjectMembers}
                submitLabel="افزودن فرد"
                className="space-y-1"
              >
                <label className="block text-[10px] text-muted-foreground">
                  یک نفر
                </label>
                <select
                  name="user_ids"
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    انتخاب فرد…
                  </option>
                  {availablePeople.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.fullName}
                      {person.department ? ` · ${person.department}` : ""}
                    </option>
                  ))}
                </select>
              </AdminForm>
            </div>
          </details>
        ) : null}
      </div>
    </section>
  );
}
