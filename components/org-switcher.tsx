"use client";

import { useRouter } from "next/navigation";
import {
  Building2Icon,
  CheckIcon,
  ChevronsUpDownIcon,
  PlusIcon,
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
  useSidebar,
} from "@/components/ui/sidebar";
import { ROLE_LABELS, toAppRole } from "@/lib/auth/roles";

export type OrgSwitcherOrg = {
  id: string;
  slug: string;
  name: string;
  role: string;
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
  const { isMobile } = useSidebar();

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
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <Building2Icon className="size-4" />
            </div>
            <div className="grid flex-1 text-start text-sm leading-tight">
              <span className="truncate font-medium">{current.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {ROLE_LABELS[toAppRole(current.role)]}
              </span>
            </div>
            <ChevronsUpDownIcon className="ms-auto size-4 group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                سازمان‌های من
              </DropdownMenuLabel>
              {orgs.map((org) => (
                <DropdownMenuItem
                  key={org.id}
                  onClick={() => router.push(`/${org.slug}`)}
                  className="gap-2 p-2"
                >
                  <div className="flex size-6 items-center justify-center rounded-md border">
                    <Building2Icon className="size-3.5 shrink-0" />
                  </div>
                  <span className="min-w-0 flex-1 truncate">{org.name}</span>
                  {org.slug === current.slug ? (
                    <CheckIcon className="size-3.5 shrink-0" />
                  ) : (
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {ROLE_LABELS[toAppRole(org.role)]}
                    </span>
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {canCreate ? (
              <DropdownMenuItem
                className="gap-2 p-2"
                onClick={() => router.push("/orgs?new=1")}
              >
                <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                  <PlusIcon className="size-4" />
                </div>
                <div className="font-medium text-muted-foreground">
                  سازمان جدید
                </div>
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className="gap-2 p-2"
              onClick={() => router.push("/orgs")}
            >
              <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                <UsersIcon className="size-4" />
              </div>
              <div className="font-medium text-muted-foreground">
                همه سازمان‌ها
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
