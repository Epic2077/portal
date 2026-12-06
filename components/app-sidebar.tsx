"use client";

import * as React from "react";
import {
  BarChart3Icon,
  BriefcaseIcon,
  Building2Icon,
  ShieldCheckIcon,
  User,
} from "lucide-react";

import {
  NavMain,
  type NavMainItem,
  type NavMainSubItem,
} from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import { OrgSwitcher, type OrgSwitcherOrg } from "@/components/org-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { ROLE_LABELS, toAppRole, type AppRole } from "@/lib/auth/roles";
import { SCOPE_TAGS, type Scope, type ScopeMap } from "@/lib/auth/scopes";
import type { OrgModules } from "@/lib/org/modules";

export type SidebarUser = {
  name: string;
  email: string;
  avatar?: string;
};

export type SidebarSections = {
  orgBoard: boolean;
  lunch: boolean;
  services: boolean;
  config: boolean;
  directory: boolean;
  forms: boolean;
  projects: boolean;
};
/**
 * Sidebar categories, filtered by capability scope:
 *   سازمان          org.board.view (board) + directory.view (colleagues)
 *   خدمات کارکنان  lunch/services/config view capabilities
 *   گزارش‌ها       reports.* and team.activity
 *   مدیریت         menu/users/permissions capabilities
 */
function buildNav(
  role: AppRole,
  scopes: ScopeMap,
  sections: SidebarSections,
  modules: OrgModules,
  orgSlug: string,
): NavMainItem[] {
  const nav: NavMainItem[] = [];
  const orgPath = (path: string) => `/${orgSlug}${path}`;

  const orgItems: NavMainSubItem[] = [];

  if (sections.orgBoard) {
    orgItems.push({
      title: "برد",
      isActive: false,
      slug: "org-board",
      url: orgPath("/org"),
      tag: "پیام‌ها",
    });
  }

  if (sections.directory) {
    orgItems.push({
      title: "همکاران",
      isActive: false,
      slug: "directory",
      url: orgPath("/directory"),
      tag: "تماس",
    });
  }

  if (scopes["org.manage"] !== "none") {
    orgItems.push({
      title: "تنظیمات سازمان",
      isActive: false,
      slug: "org-settings",
      url: orgPath("/admin/settings"),
      tag: "برندینگ",
    });
  }

  if (orgItems.length > 0) {
    nav.push({
      title: "سازمان",
      label: "سازمان",
      tag: "کارکنان",
      url: "#",
      icon: <Building2Icon />,
      isActive: true,
      items: orgItems,
    });
  }

  if (sections.projects) {
    nav.push({
      title: "کار و پروژه‌ها",
      label: "کار و پروژه‌ها",
      tag: "کارها",
      url: "#",
      icon: <BriefcaseIcon />,
      isActive: true,
      items: [
        {
          title: "پروژه‌ها",
          isActive: false,
          slug: "projects",
          url: orgPath("/projects"),
          tag: "پروژه",
        },
        {
          title: "کارهای من",
          isActive: false,
          slug: "project-tasks",
          url: orgPath("/tasks"),
          tag: "کارها",
        },
      ],
    });
  }

  const employeeItems: NavMainSubItem[] = [];

  if (sections.lunch) {
    employeeItems.push({
      title: "ناهار",
      isActive: true,
      slug: "lunch",
      tag: "رزرو",
    });
  }
  if (sections.services) {
    employeeItems.push({
      title: "سرویس‌ها",
      isActive: false,
      slug: "services",
      tag: "سفارش",
    });
  }
  if (sections.forms) {
    employeeItems.push({
      title: "درخواست ها",
      isActive: false,
      slug: "forms",
      url: orgPath("/forms"),
      tag: "درخواست",
    });
  }
  if (sections.config) {
    employeeItems.push({
      title: "کانفیگ",
      isActive: false,
      slug: "config",
      tag: "اشتراک",
    });
  }

  if (employeeItems.length > 0) {
    nav.push({
      title: "خدمات کارکنان",
      label: "خدمات کارکنان",
      url: "#",
      icon: <User />,
      isActive: true,
      items: employeeItems,
    });
  }

  const reportItems: NavMainSubItem[] = [];
  const lunchScope: Scope = scopes["reports.lunch"];
  const servicesScope: Scope = scopes["reports.services"];

  if (modules.projects && scopes["projects.view"] !== "none") {
    reportItems.push({
      title: "تحلیل و روزنگار کارها",
      isActive: false,
      slug: "analytics",
      url: orgPath("/analytics"),
      tag: SCOPE_TAGS[scopes["projects.view"]],
    });
  }
  if (modules.lunch && lunchScope !== "none") {
    // One lunch tab: the monthly report and the day list live on the same page.
    reportItems.push({
      title: "ناهار — گزارش و لیست روز",
      isActive: false,
      slug: "admin-lunch",
      url: orgPath("/admin"),
      tag: SCOPE_TAGS[lunchScope],
    });
  }
  if (modules.services && servicesScope !== "none") {
    reportItems.push({
      title: "گزارش سرویس‌ها",
      isActive: false,
      slug: "admin-services",
      url: orgPath("/admin/services"),
      tag: SCOPE_TAGS[servicesScope],
    });
  }
  if (scopes["team.activity"] !== "none") {
    reportItems.push({
      title: "فعالیت تیم",
      isActive: false,
      slug: "admin-team",
      url: orgPath("/admin/team"),
      tag: SCOPE_TAGS[scopes["team.activity"]],
    });
  }

  if (reportItems.length > 0) {
    nav.push({
      title: "گزارش‌ها",
      label: "گزارش‌ها",
      tag: role === "manager" ? "تیم من" : "مجموعه",
      url: "#",
      icon: <BarChart3Icon />,
      isActive: false,
      items: reportItems,
    });
  }

  const adminItems: NavMainSubItem[] = [];

  if (modules.lunch && scopes["menu.manage"] !== "none") {
    adminItems.push({
      title: "مدیریت منو",
      isActive: false,
      slug: "admin-menu",
      url: orgPath("/admin/menu"),
      tag: "تنظیمات",
    });
  }

  if (modules.services && scopes["services.manage"] !== "none") {
    adminItems.push({
      title: "مدیریت سرویس‌ها",
      isActive: false,
      slug: "admin-services-manage",
      url: orgPath("/admin/services#manage"),
      tag: "سرویس‌ها",
    });
  }

  if (modules.config && scopes["digital.manage"] !== "none") {
    adminItems.push({
      title: "مدیریت کانفیگ‌ها",
      isActive: false,
      slug: "admin-config",
      url: orgPath("/admin/config"),
      tag: SCOPE_TAGS[scopes["digital.manage"]],
    });
  }

  if (scopes["org.events.manage"] !== "none") {
    adminItems.push({
      title: "رویدادها",
      isActive: false,
      slug: "admin-events",
      url: orgPath("/admin/events"),
      tag: "رویداد",
    });
  }

  if (modules.forms && scopes["forms.manage"] !== "none") {
    adminItems.push({
      title: "مدیریت فرم‌ها",
      isActive: false,
      slug: "admin-forms",
      url: orgPath("/admin/forms"),
      tag: "فرم",
    });
  }

  const usersScope: Scope =
    scopes["users.manage"] !== "none" ? "all" : scopes["users.view"];
  if (usersScope !== "none") {
    adminItems.push({
      title: "کاربران و نقش‌ها",
      isActive: false,
      slug: "admin-users",
      url: orgPath("/admin/users"),
      tag: SCOPE_TAGS[usersScope],
    });
  }

  if (
    scopes["org.members.manage"] !== "none" ||
    scopes["org.members.invite"] !== "none"
  ) {
    adminItems.push({
      title: "اعضا و دعوت‌ها",
      isActive: false,
      slug: "admin-members",
      url: orgPath("/admin/members"),
      tag: "اعضا",
    });
  }

  if (
    scopes["permissions.manage"] !== "none" ||
    scopes["teams.manage"] !== "none"
  ) {
    adminItems.push({
      title: "دسترسی‌ها و تیم‌ها",
      isActive: false,
      slug: "admin-permissions",
      url: orgPath("/admin/permissions"),
      tag: "مالک",
    });
  }

  if (adminItems.length > 0) {
    nav.push({
      title: "مدیریت",
      label: "مدیریت",
      tag: ROLE_LABELS[role],
      url: "#",
      icon: <ShieldCheckIcon />,
      isActive: false,
      items: adminItems,
    });
  }

  return nav;
}

export function AppSidebar({
  user,
  role,
  scopes,
  sections,
  modules,
  teamManager,
  orgSlug,
  orgs,
  currentOrg,
  canCreateOrg,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  user: SidebarUser;
  role: string;
  scopes: ScopeMap;
  sections: SidebarSections;
  modules: OrgModules;
  teamManager?: boolean;
  orgSlug: string;
  orgs: OrgSwitcherOrg[];
  currentOrg: OrgSwitcherOrg;
  canCreateOrg: boolean;
}) {
  const appRole = toAppRole(role);
  const nav = React.useMemo(
    () => buildNav(appRole, scopes, sections, modules, orgSlug),
    [appRole, scopes, sections, modules, orgSlug],
  );

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <OrgSwitcher
          orgs={orgs}
          current={currentOrg}
          canCreate={canCreateOrg}
        />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={nav} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} role={role} teamManager={teamManager} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
