import { Bell } from "lucide-react";
import Image from "next/image";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { getInitials } from "@/lib/utils";

export default function Header({
  user,
  orgName,
  orgLogo,
  orgLogoBackground,
  orgTagline,
}: {
  user: {
    name: string;
    avatar?: string;
  };
  orgName: string;
  orgLogo?: string | null;
  orgLogoBackground?: string | null;
  orgTagline?: string | null;
}) {
  return (
    <header className="mb-1 flex items-center justify-between gap-2 border-b-2 border-border pb-2 sm:gap-3">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <SidebarTrigger className="size-9 shrink-0 rounded-xl border border-border bg-card shadow-xs rtl:-scale-x-100 md:size-7 md:rounded-[min(var(--radius-md),12px)] md:border-transparent md:bg-transparent md:shadow-none" />
        <span
          className="hidden size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg md:flex"
          style={
            orgLogoBackground
              ? { backgroundColor: orgLogoBackground }
              : undefined
          }
        >
          <Image
            src={orgLogo ?? "/logo/logo.png"}
            alt=""
            width={36}
            height={36}
            unoptimized
            className="size-8 object-contain"
          />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5 sm:gap-2">
          <p className="truncate text-base font-bold sm:text-xl">{orgName}</p>
          <p className="truncate text-[11px] text-muted-foreground sm:text-sm">
            {orgTagline ?? "پورتال خدمات کارمندان"}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-6">
        <Bell className="size-5" />
        <Avatar>
          {user.avatar ? (
            <AvatarImage src={user.avatar} alt={user.name} />
          ) : null}
          <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
