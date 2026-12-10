import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getMyAccess } from "@/lib/auth/permissions";
import { orgBasePath } from "@/lib/auth/org-path";
import { cn } from "@/lib/utils";

import { AccessView } from "./views/access-view";
import { MembersView } from "./views/members-view";
import UsersView from "@/components/admin/managment/UsersView";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type AdminPeopleView = "accounts" | "members" | "access";

const VIEW_COPY: Record<AdminPeopleView, { label: string; hint: string }> = {
  accounts: {
    label: "حساب‌ها",
    hint: "ساخت و ویرایش حساب کارکنان، نقش و کد پرسنلی",
  },
  members: {
    label: "اعضا و دعوت‌ها",
    hint: "وضعیت اعضا، نقش سازمانی و لینک‌های دعوت",
  },
  access: {
    label: "دسترسی‌ها",
    hint: "ماتریس نقش‌ها، تیم‌ها و استثناهای فردی",
  },
};

/**
 * One admin tab for people and access: accounts, members/invites and the role
 * matrix used to live on three separate pages (and three sidebar entries), even
 * though they answer the same question — who is in the org and what may they do.
 * Each view keeps its own capability guard.
 */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();

  const params = await searchParams;
  const access = await getMyAccess();

  const tabs: AdminPeopleView[] = [];
  if (access.scopes["users.view"] !== "none") tabs.push("accounts");
  if (
    access.scopes["org.members.manage"] !== "none" ||
    access.scopes["org.members.invite"] !== "none"
  ) {
    tabs.push("members");
  }
  if (access.scopes["permissions.manage"] !== "none") {
    tabs.push("access");
  }

  if (tabs.length === 0) {
    redirect((await orgBasePath()) || "/orgs");
  }

  const requested = typeof params.view === "string" ? params.view : null;
  const view: AdminPeopleView =
    requested && (tabs as string[]).includes(requested)
      ? (requested as AdminPeopleView)
      : tabs[0];

  return (
    <div className="space-y-5">
      <nav
        aria-label="بخش‌های کاربران و دسترسی"
        className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/30 p-1 px-1 py-2"
      >
        {tabs.map((tab) => {
          const selected = tab === view;
          return (
            <Link
              key={tab}
              href={`?view=${tab}`}
              aria-current={selected ? "page" : undefined}
              title={VIEW_COPY[tab].hint}
              className={cn(
                "rounded-lg px-4 py-1.5 text-[11px] font-medium transition-colors border border-foreground/50",
                selected
                  ? " text-foreground shadow-xs bg-accent"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {VIEW_COPY[tab].label}
            </Link>
          );
        })}
      </nav>

      <Suspense fallback={<UsersSkeleton />}>
        {view === "accounts" ? (
          <UsersView searchParams={params} />
        ) : view === "members" ? (
          <MembersView searchParams={searchParams} />
        ) : (
          <AccessView />
        )}
      </Suspense>
    </div>
  );
}

function UsersSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-12 animate-pulse rounded-lg bg-muted" />
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-16 animate-pulse rounded-lg bg-muted" />
        <div className="h-16 animate-pulse rounded-lg bg-muted" />
        <div className="h-16 animate-pulse rounded-lg bg-muted" />
        <div className="h-16 animate-pulse rounded-lg bg-muted" />
      </div>
      <div className="h-12 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-3 xl:grid-cols-2">
        <div className="h-56 animate-pulse rounded-xl bg-muted" />
        <div className="h-56 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}
