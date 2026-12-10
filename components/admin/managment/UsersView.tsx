import { generateAvailableEmployeeCode } from "@/lib/auth/employee-code";
import { orgBasePath } from "@/lib/auth/org-path";
import { APP_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/auth/roles";
import { getAdminUsers } from "@/lib/data/admin-users";
import { SearchParams } from "next/dist/server/request/search-params";
import { connection } from "next/server";
import { CopyCredentials } from "../copy-credentials";
import { DownloadIcon } from "lucide-react";
import { adminFieldClass } from "@/lib/admin/styles";
import Link from "next/link";
import { AdminForm } from "../admin-form";
import { createAdminUser } from "@/app/[org]/admin/users/actions";
import UserCard from "./UserCard";
import { Input } from "@/components/ui/input";

export default async function UsersView({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();

  const base = await orgBasePath();
  const params = await searchParams;
  const {
    actorRole,
    actorId,
    assignableRoles,
    users,
    departments,
    filters,
    counts,
    canManageUsers,
    canManageOwners,
  } = await getAdminUsers({
    role: typeof params.role === "string" ? params.role : null,
    department:
      typeof params.department === "string" ? params.department : null,
    q: typeof params.q === "string" ? params.q : "",
  });
  const hasFilters = Boolean(filters.q || filters.role || filters.department);
  // Every new account gets a staff code; the form shows a ready suggestion so
  // the admin never has to invent one.
  const suggestedEmployeeCode = canManageUsers
    ? await generateAvailableEmployeeCode()
    : "";

  const exportParams = new URLSearchParams();
  if (filters.role) exportParams.set("role", filters.role);
  if (filters.department) exportParams.set("department", filters.department);
  if (filters.q) exportParams.set("q", filters.q);
  const exportQuery = exportParams.toString();
  const exportHref = `${base}/admin/users/export${exportQuery ? `?${exportQuery}` : ""}`;

  const credentialsText = [
    "فهرست کاربران (نام کاربری و کد پرسنلی)",
    "",
    ...users.map(
      (user, index) =>
        `${index + 1}) ${user.fullName} — نام کاربری: ${user.username} — کد پرسنلی: ${user.employeeCode ?? "—"}`,
    ),
  ].join("\n");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight">کاربران و نقش‌ها</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {canManageUsers
              ? "ساخت، ویرایش و حذف حساب کارکنان؛ رمز عبور اولیه را مدیر تعیین می‌کند و کارمند در اولین ورود آن را تغییر می‌دهد."
              : "فهرست کارکنانی که به آن‌ها دسترسی دارید (فقط‌خواندنی)."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            نقش شما: {ROLE_LABELS[actorRole]}
          </span>
          {users.length > 0 ? (
            <>
              <CopyCredentials text={credentialsText} />
              <a
                href={exportHref}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                <DownloadIcon className="size-3.5" />
                خروجی اکسل
              </a>
            </>
          ) : null}
        </div>
      </div>

      <datalist id="department-options">
        {departments.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <form
        method="get"
        className="flex flex-wrap items-end gap-2 rounded-xl border bg-card p-3"
      >
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">جستجو</span>
          <Input
            name="q"
            defaultValue={filters.q}
            placeholder="نام، نام کاربری، کد پرسنلی یا تلفن"
            className="h-8 w-56 text-xs"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">نقش</span>
          <select
            name="role"
            defaultValue={filters.role ?? ""}
            className={adminFieldClass}
          >
            <option value="">همه نقش‌ها</option>
            {APP_ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">واحد سازمانی</span>
          <select
            name="department"
            defaultValue={filters.department ?? ""}
            className={adminFieldClass}
          >
            <option value="">همه واحدها</option>
            {departments.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="h-8 rounded-md border px-3 text-xs hover:bg-muted"
        >
          اعمال فیلتر
        </button>
        {hasFilters ? (
          <Link
            href={`${base}/admin/users`}
            className="h-8 rounded-md px-3 text-xs leading-8 text-muted-foreground hover:bg-muted"
          >
            پاک کردن
          </Link>
        ) : null}
        <span className="ms-auto text-[11px] text-muted-foreground tabular-nums">
          {counts.visible} کاربر · {counts.active} فعال · {counts.managers} مدیر
        </span>
      </form>

      <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {APP_ROLES.map((role) => (
          <div key={role} className="rounded-lg border bg-muted/20 p-3">
            <p className="text-xs font-semibold">{ROLE_LABELS[role]}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {ROLE_DESCRIPTIONS[role]}
            </p>
          </div>
        ))}
      </div>

      <details
        className="rounded-xl border bg-card"
        open={canManageUsers && users.length === 0}
      >
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">
          {canManageUsers
            ? "افزودن کاربر جدید"
            : "افزودن کاربر جدید (بدون دسترسی)"}
        </summary>
        <div className="border-t p-4">
          {canManageUsers ? (
            <AdminForm
              action={createAdminUser}
              submitLabel="ایجاد حساب"
              className="space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">
                    نام و نام خانوادگی *
                  </span>
                  <Input
                    name="full_name"
                    required
                    placeholder="مثلاً سارا محمدی"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">
                    نام کاربری * (برای ورود)
                  </span>
                  <Input
                    name="username"
                    required
                    dir="auto"
                    placeholder="سارا محمدی"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">
                    کد پرسنلی (خودکار)
                  </span>
                  <Input
                    name="employee_code"
                    dir="ltr"
                    defaultValue={suggestedEmployeeCode}
                    maxLength={24}
                    className="text-left"
                  />
                  <span className="block text-[10px] text-muted-foreground">
                    پیشنهادی؛ می‌توانید عوض کنید یا خالی بگذارید تا خودکار ساخته
                    شود. بعداً هم قابل ویرایش است.
                  </span>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">واحد سازمانی</span>
                  <Input
                    name="department"
                    list="department-options"
                    placeholder="مالی"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">شماره تماس</span>
                  <Input
                    name="phone"
                    dir="ltr"
                    inputMode="tel"
                    placeholder="09121234567"
                    className="text-left"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">نقش</span>
                  <select
                    name="role"
                    defaultValue="employee"
                    className={adminFieldClass}
                  >
                    {assignableRoles.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-muted-foreground">
                    رمز عبور اولیه * (حداقل ۶ کاراکتر)
                  </span>
                  <Input
                    name="password"
                    type="password"
                    dir="ltr"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="••••••"
                    className="text-left"
                  />
                </label>
              </div>
              <p className="text-[11px] text-muted-foreground">
                ایمیل ورود به‌صورت خودکار از کد پرسنلی ساخته می‌شود
                (emp-&lt;code&gt;@staff.local).
              </p>
            </AdminForm>
          ) : (
            <p className="text-xs text-muted-foreground">
              فقط مالک می‌تواند حساب بسازد یا ویرایش کند. از صفحهٔ «دسترسی‌ها و
              تیم‌ها» می‌توانید این دسترسی را به نقش‌های دیگر بدهید.
            </p>
          )}
        </div>
      </details>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">فهرست کاربران</h2>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {users.length} کاربر
          </span>{" "}
        </div>

        {users.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
            هنوز کاربری ثبت نشده است.
          </p>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {users.map((user) => (
              <UserCard
                key={user.id}
                user={user}
                actorId={actorId}
                base={base}
                canManageUsers={canManageUsers}
                canManageOwners={canManageOwners}
                assignableRoles={assignableRoles}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
