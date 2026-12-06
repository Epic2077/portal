import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { OrgCreationWizard } from "@/components/org/org-creation-wizard";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { canCreateOrganization } from "@/lib/auth/active-org";
import { getClaims } from "@/lib/auth/session";
import { getInitials } from "@/lib/utils";

export const instant = false;

export default async function NewOrganizationPage() {
  await connection();

  const claims = await getClaims();
  if (!claims) {
    redirect("/login?next=%2Forgs%2Fnew");
  }

  // Creating a second free org is not possible; the picker explains why.
  if (!(await canCreateOrganization())) {
    redirect("/orgs");
  }

  const displayName = claims.fullName?.trim() || claims.email || "کاربر";

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Link href="/orgs" className="flex items-center gap-3">
            <Image
              src="/logo/logo.png"
              alt="پورتال"
              width={40}
              height={40}
              className="size-10 rounded-xl object-contain"
              priority
            />
            <span>
              <span className="block text-sm font-bold">پورتال سازمانی</span>
              <span className="block text-[11px] text-muted-foreground">
                راه‌اندازی سازمان تازه
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Avatar className="size-8">
              {claims.avatarUrl ? (
                <AvatarImage src={claims.avatarUrl} alt={displayName} />
              ) : null}
              <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
            </Avatar>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-6 pb-10">
        <OrgCreationWizard />
      </main>
    </div>
  );
}
