import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AppRole, ROLE_LABELS } from "@/lib/auth/roles";
import { AdminUserRow } from "@/lib/data/admin-users";
import { cn, formatDateTime, getInitials } from "@/lib/utils";
import InfoRow from "./InfoRow";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { AdminForm } from "../admin-form";
import {
  deleteAdminUser,
  updateAdminUser,
} from "@/app/[org]/admin/users/actions";
import { Input } from "@/components/ui/input";
import { adminFieldClass } from "@/lib/admin/styles";
import { ConfirmSubmit } from "../confirm-submit";

export default function UserCard({
  user,
  actorId,
  base,
  canManageUsers,
  canManageOwners,
  assignableRoles,
}: {
  user: AdminUserRow;
  actorId: string;
  base: string;
  canManageUsers: boolean;
  canManageOwners: boolean;
  assignableRoles: AppRole[];
}) {
  const isSelf = user.id === actorId;
  const canEdit = canManageUsers && (canManageOwners || user.role !== "owner");
  const roleOptions = assignableRoles.includes(user.role as AppRole)
    ? assignableRoles
    : ([...assignableRoles, user.role] as AppRole[]);

  return (
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar>
            <AvatarFallback>{getInitials(user.fullName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            <p
              className="truncate text-[11px] text-muted-foreground"
              dir="auto"
            >
              {user.username}
              {isSelf ? " · شما" : ""}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
            {ROLE_LABELS[user.role]}
          </span>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-medium",
              user.isActive
                ? "bg-emerald-600/10 text-emerald-700"
                : "bg-muted text-muted-foreground",
            )}
          >
            {user.isActive ? "فعال" : "غیرفعال"}
          </span>
        </div>
      </div>

      <dl className="grid gap-x-4 gap-y-1.5 border-t pt-3 text-xs sm:grid-cols-2">
        <InfoRow label="کد پرسنلی" value={user.employeeCode ?? "—"} ltr />
        <InfoRow label="شماره تماس" value={user.phone ?? "—"} ltr />
        <InfoRow label="واحد سازمانی" value={user.department ?? "—"} />
        <InfoRow label="آخرین ورود" value={formatDateTime(user.lastSignInAt)} />
        <InfoRow label="تاریخ ایجاد" value={formatDateTime(user.createdAt)} />
        <InfoRow label="ایمیل ورود" value={user.email ?? "—"} ltr mono />
      </dl>

      {canManageUsers ? (
        <Link
          href={`${base}/admin/permissions/people/${user.id}`}
          className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
        >
          استثناهای دسترسی
          <ChevronLeftIcon className="size-3 rotate-180" />
        </Link>
      ) : null}

      {canEdit ? (
        <details className="border-t pt-2">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
            ویرایش حساب
          </summary>

          <AdminForm
            key={`${user.id}-${user.role}-${user.isActive}`}
            action={updateAdminUser}
            submitLabel="ذخیره تغییرات"
            size="sm"
            className="mt-3 space-y-3"
          >
            <input type="hidden" name="user_id" value={user.id} />
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">
                  نام و نام خانوادگی
                </span>
                <Input name="full_name" defaultValue={user.fullName} required />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">واحد سازمانی</span>
                <Input
                  name="department"
                  list="department-options"
                  defaultValue={user.department ?? ""}
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">شماره تماس</span>
                <Input
                  name="phone"
                  dir="ltr"
                  inputMode="tel"
                  defaultValue={user.phone ?? ""}
                  className="text-left"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-muted-foreground">نقش</span>
                <select
                  name="role"
                  defaultValue={user.role}
                  className={adminFieldClass}
                >
                  {roleOptions.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                name="is_active"
                defaultChecked={user.isActive}
                className="size-4 accent-primary"
              />
              حساب فعال است
            </label>
          </AdminForm>

          {isSelf ? (
            <p className="mt-2 text-[11px] text-muted-foreground">
              نمی‌توانید نقش خودتان را تغییر دهید یا حسابتان را حذف/غیرفعال
              کنید.
            </p>
          ) : (
            <div className="mt-3 border-t pt-3">
              <AdminForm
                action={deleteAdminUser}
                submitSlot={
                  <ConfirmSubmit
                    message={`حساب «${user.fullName}» حذف شود؟ این کار قابل بازگشت نیست.`}
                  >
                    حذف حساب
                  </ConfirmSubmit>
                }
              >
                <input type="hidden" name="user_id" value={user.id} />
              </AdminForm>
            </div>
          )}
        </details>
      ) : (
        <p className="border-t pt-2 text-[11px] text-muted-foreground">
          فقط مالک می‌تواند حساب مالک را تغییر دهد یا حذف کند.
        </p>
      )}
    </div>
  );
}
