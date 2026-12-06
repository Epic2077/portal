import { Suspense } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { MailIcon, ShieldIcon, UserPlusIcon } from "lucide-react";

import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { CopyCredentials } from "@/components/admin/copy-credentials";
import { Input } from "@/components/ui/input";
import { adminFieldClass } from "@/lib/admin/styles";
import { ROLE_LABELS, type AppRole } from "@/lib/auth/roles";
import type { OrgInviteRow, OrgMemberRow } from "@/lib/data/admin-members";
import { getAdminMembers } from "@/lib/data/admin-members";
import { cn } from "@/lib/utils";

import {
  createInvite,
  removeMember,
  revokeInvite,
  setMemberStatus,
  updateMemberRole,
} from "../../members/actions";

const ASSIGNABLE_ROLES: AppRole[] = ["employee", "manager", "ceo", "admin"];

const STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-700",
  suspended: "bg-destructive/10 text-destructive",
  invited: "bg-amber-500/10 text-amber-700",
};

const STATUS_LABELS: Record<string, string> = {
  active: "فعال",
  suspended: "تعلیق",
  invited: "دعوت‌شده",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fa-IR-u-nu-latn", {
    dateStyle: "medium",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

export function MembersView({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<MembersSkeleton />}>
      <MembersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MembersContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();

  const params = await searchParams;
  const { canManage, canInvite, actorIsOwner, members, invites } =
    await getAdminMembers();

  const createdToken =
    typeof params.invite === "string" ? params.invite : null;
  const inviteUrl = createdToken ? await absoluteInviteUrl(createdToken) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight">اعضا و دعوت‌ها</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            اعضای این سازمان را مدیریت کنید یا با لینک دعوت عضو تازه اضافه
            کنید.
          </p>
        </div>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
          {members.length} عضو
        </span>
      </div>

      {inviteUrl ? (
        <section className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <MailIcon className="size-4 text-emerald-600" />
            لینک دعوت ساخته شد
          </h2>
          <p className="text-[11px] text-muted-foreground">
            این لینک فقط همین یک‌بار نمایش داده می‌شود؛ آن را برای فرد مورد نظر
            بفرستید.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code
              dir="ltr"
              className="min-w-0 flex-1 truncate rounded-lg border bg-background px-2.5 py-1.5 text-[11px]"
            >
              {inviteUrl}
            </code>
            <CopyCredentials text={inviteUrl} label="کپی لینک دعوت" />
          </div>
        </section>
      ) : null}

      {canManage ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldIcon className="size-4 text-muted-foreground" />
            اعضای سازمان
          </h2>
          {members.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
              هنوز عضوی ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {members.map((member) => (
                <MemberItem
                  key={member.userId}
                  member={member}
                  canManage={canManage}
                  actorIsOwner={actorIsOwner}
                />
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {canInvite ? (
        <section className="space-y-3 rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2">
            <UserPlusIcon className="size-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold">دعوت عضو جدید</h2>
          </div>
          <AdminForm
            action={createInvite}
            submitLabel="ساخت لینک دعوت"
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">نقش عضو</span>
                <select
                  name="role"
                  defaultValue="employee"
                  className={adminFieldClass}
                >
                  {ASSIGNABLE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">
                  ایمیل (اختیاری — لینک فقط برای این ایمیل کار می‌کند)
                </span>
                <Input
                  name="email"
                  type="email"
                  dir="ltr"
                  placeholder="name@company.com"
                  className="text-left"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">
                  کد پرسنلی (اختیاری)
                </span>
                <Input name="employeeCode" dir="ltr" className="text-left" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">تعداد استفاده</span>
                <Input
                  name="maxUses"
                  type="number"
                  min={1}
                  max={500}
                  defaultValue={1}
                  dir="ltr"
                  className="text-left"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">اعتبار (روز)</span>
                <Input
                  name="expiresInDays"
                  type="number"
                  min={1}
                  max={30}
                  defaultValue={7}
                  dir="ltr"
                  className="text-left"
                />
              </label>
            </div>
            <p className="text-[11px] text-muted-foreground">
              لینک فقط یک‌بار ساخته و نمایش داده می‌شود؛ برای لغو آن از فهرست
              پایین استفاده کنید.
            </p>
          </AdminForm>
        </section>
      ) : null}

      {canInvite ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">لینک‌های دعوت</h2>
          {invites.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
              هنوز لینک دعوتی ساخته نشده است.
            </p>
          ) : (
            <ul className="divide-y rounded-xl border bg-card text-xs">
              {invites.map((invite) => (
                <InviteItem key={invite.id} invite={invite} />
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}

function MemberItem({
  member,
  canManage,
  actorIsOwner,
}: {
  member: OrgMemberRow;
  canManage: boolean;
  actorIsOwner: boolean;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {member.fullName}
          {member.isSelf ? (
            <span className="ms-1 text-[10px] text-muted-foreground">(شما)</span>
          ) : null}
        </p>
        <p className="truncate text-[11px] text-muted-foreground">
          {member.username} · {member.employeeCode ?? "بدون کد"} ·{" "}
          {member.department ?? "بدون دپارتمان"}
        </p>
      </div>

      <span
        className={cn(
          "rounded-full px-2 py-0.5 text-[10px] font-medium",
          STATUS_STYLES[member.status] ?? "bg-muted text-muted-foreground",
        )}
      >
        {STATUS_LABELS[member.status] ?? member.status}
      </span>

      {member.role === "owner" ? (
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
          مالک سازمان
        </span>
      ) : null}

      {canManage &&
      !member.isSelf &&
      (member.role !== "owner" || actorIsOwner) ? (
        <div className="flex flex-wrap items-center gap-2">
          {member.role !== "owner" ? (
            <AdminForm
              action={updateMemberRole}
              submitLabel="ذخیره نقش"
              size="sm"
              variant="outline"
              className="flex items-center gap-1.5"
            >
              <input type="hidden" name="userId" value={member.userId} />
              <select
                name="role"
                defaultValue={member.role}
                className={cn(adminFieldClass, "h-8 w-28")}
              >
                {ASSIGNABLE_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </AdminForm>
          ) : null}

          <AdminForm
            action={setMemberStatus}
            submitLabel={member.status === "active" ? "تعلیق" : "فعال‌سازی"}
            size="sm"
            variant="outline"
          >
            <input type="hidden" name="userId" value={member.userId} />
            <input
              type="hidden"
              name="status"
              value={member.status === "active" ? "suspended" : "active"}
            />
          </AdminForm>

          <AdminForm
            action={removeMember}
            hideSubmit
            submitSlot={
              <ConfirmSubmit
                message={`«${member.fullName}» از این سازمان حذف شود؟`}
              >
                حذف
              </ConfirmSubmit>
            }
          >
            <input type="hidden" name="userId" value={member.userId} />
          </AdminForm>
        </div>
      ) : null}
    </li>
  );
}

function InviteItem({ invite }: { invite: OrgInviteRow }) {
  const label = invite.revokedAt
    ? "لغو شده"
    : invite.isExpired
      ? "منقضی"
      : invite.uses >= invite.maxUses
        ? "استفاده شده"
        : "فعال";

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-2.5">
      <span className="font-medium">{ROLE_LABELS[invite.role]}</span>
      <span dir="ltr" className="text-muted-foreground">
        {invite.email ?? "هر کاربر با لینک"}
      </span>
      <span className="text-muted-foreground">
        {invite.uses}/{invite.maxUses} استفاده
      </span>
      <span className="text-muted-foreground">
        انقضا: {formatDate(invite.expiresAt)}
      </span>
      <span
        className={cn(
          "rounded-full px-2 py-0.5 text-[10px] font-medium",
          label === "فعال"
            ? "bg-emerald-500/10 text-emerald-700"
            : "bg-muted text-muted-foreground",
        )}
      >
        {label}
      </span>
      {!invite.revokedAt ? (
        <span className="ms-auto">
          <AdminForm
            action={revokeInvite}
            hideSubmit
            submitSlot={
              <ConfirmSubmit message="این لینک دعوت لغو شود؟">
                لغو لینک
              </ConfirmSubmit>
            }
          >
            <input type="hidden" name="inviteId" value={invite.id} />
          </AdminForm>
        </span>
      ) : null}
    </li>
  );
}

async function absoluteInviteUrl(token: string): Promise<string> {
  const path = `/join/${token}`;
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return `${configured.replace(/\/+$/, "")}${path}`;
  }

  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "";
  if (!host) {
    return path;
  }

  const proto =
    headerStore.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");

  return `${proto}://${host}${path}`;
}

function MembersSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted/50" />
      <div className="h-40 animate-pulse rounded-xl bg-muted/50" />
      <div className="h-32 animate-pulse rounded-xl bg-muted/50" />
    </div>
  );
}
