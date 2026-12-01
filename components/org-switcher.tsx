"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  CheckIcon,
  ChevronsUpDownIcon,
  PlusIcon,
  StarIcon,
  UsersIcon,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { ROLE_LABELS, toAppRole } from "@/lib/auth/roles";

export type OrgSwitcherOrg = {
  id: string;
  slug: string;
  name: string;
  role: string;
  isDefault?: boolean;
  /** Custom org logo; null/undefined renders the portal logo. */
  logoUrl?: string | null;
  /** Colour behind the logo tile; null keeps it transparent. */
  logoBackground?: string | null;
};

/** Shadcn-style team switcher, wired to the caller's organizations. */
export function OrgSwitcher({
  orgs,
  current,
  canCreate,
}: {
  orgs: OrgSwitcherOrg[];
  current: OrgSwitcherOrg;
  canCreate: boolean;
}) {
  const router = useRouter();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="aria-expanded:bg-sidebar-accent"
              />
            }
          >
            <div
              className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background"
              style={
                current.logoBackground
                  ? { backgroundColor: current.logoBackground }
                  : undefined
              }
            >
              <Image
                src={current.logoUrl ?? "/logo/logo.png"}
                alt=""
                width={32}
                height={32}
                unoptimized
                className="size-7 object-contain"
              />
            </div>
            <div className="grid flex-1 text-start text-sm leading-tight">
              <span className="truncate font-semibold">{current.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {ROLE_LABELS[toAppRole(current.role)]}
                {current.isDefault ? " · پیش‌فرض" : ""}
              </span>
            </div>
            <ChevronsUpDownIcon className="ms-auto size-4 group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-64"
            align="start"
            side="bottom"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-[10px] text-muted-foreground">
                سازمان‌های من
              </DropdownMenuLabel>
              {orgs.map((org) => (
                <DropdownMenuItem
                  key={org.id}
                  onClick={() => router.push(`/${org.slug}`)}
                >
                  <div
                    className="flex size-6 items-center justify-center overflow-hidden rounded-md border bg-background"
                    style={
                      org.logoBackground
                        ? { backgroundColor: org.logoBackground }
                        : undefined
                    }
                  >
                    <Image
                      src={org.logoUrl ?? "/logo/logo.png"}
                      alt=""
                      width={24}
                      height={24}
                      unoptimized
                      className="size-5 object-contain"
                    />
                  </div>
                  <span className="min-w-0 flex-1 truncate">{org.name}</span>
                  {org.isDefault ? (
                    <StarIcon
                      aria-label="سازمان پیش‌فرض"
                      className="size-3 shrink-0 fill-amber-400 text-amber-500"
                    />
                  ) : null}
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {ROLE_LABELS[toAppRole(org.role)]}
                  </span>
                  {org.slug === current.slug ? (
                    <CheckIcon className="size-3.5 shrink-0" />
                  ) : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {canCreate ? (
              <DropdownMenuItem
                onClick={() => router.push("/orgs?new=1")}
              >
                <PlusIcon />
                سازمان جدید
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onClick={() => router.push("/orgs")}>
              <UsersIcon />
              همه سازمان‌ها
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
