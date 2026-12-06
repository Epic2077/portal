import { cookies } from "next/headers";

import { AppSidebar } from "@/components/app-sidebar";
import Header from "@/components/layout/Header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
  canCreateOrganization,
  listMyOrganizations,
  requireActiveOrganization,
} from "@/lib/auth/active-org";
import { getMyAccessForOrg } from "@/lib/auth/permissions";
import { getCurrentProfile } from "@/lib/auth/session";

/**
 * The shell reads the session and the org membership, so it blocks on the
 * server instead of streaming a sidebar skeleton. Wrapping it in <Suspense>
 * inside SidebarProvider (a client component) produced a hydration mismatch in
 * production.
 */
export const instant = false;

export default async function AppLayout({
  children,
  modal,
  params,
}: {
  children: React.ReactNode;
  modal?: React.ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org: slug } = await params;
  // 404 for non-members and suspended memberships; the org picker is at /orgs.
  const org = await requireActiveOrganization(slug);
  const profile = await getCurrentProfile();
  const access = await getMyAccessForOrg(org.id);
  const [orgs, canCreateOrg] = await Promise.all([
    listMyOrganizations(),
    canCreateOrganization(),
  ]);
  const cookieStore = await cookies();
  // SidebarProvider writes this cookie on toggle; read it so the collapsed
  // state survives reloads and matches between server and client.
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  const user = {
    name: profile.full_name,
    email: profile.email ?? "",
    avatar: profile.avatar_url ?? "",
  };

  const switchableOrgs = orgs
    .filter((item) => item.status === "active")
    .map(
      ({ id, slug: itemSlug, name, role, isDefault, logoUrl, logoBackground }) => ({
        id,
        slug: itemSlug,
        name,
        role,
        isDefault,
        logoUrl,
        logoBackground,
      }),
    );

  return (
    <>
      <SidebarProvider
        defaultOpen={defaultOpen}
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebar
          side="right"
          variant="inset"
          user={user}
          role={org.role}
          orgSlug={org.slug}
          orgs={switchableOrgs}
          currentOrg={{
            id: org.id,
            slug: org.slug,
            name: org.name,
            role: org.role,
            isDefault:
              switchableOrgs.find((item) => item.id === org.id)?.isDefault ??
              false,
            logoUrl: org.logoUrl,
            logoBackground: org.logoBackground,
          }}
          canCreateOrg={canCreateOrg}
          scopes={access.scopes}
          modules={org.modules}
          sections={{
            orgBoard: org.modules.board && access.hasAccess("org.board.view"),
            lunch: org.modules.lunch && access.hasAccess("lunch.view"),
            services: org.modules.services && access.hasAccess("services.view"),
            config: org.modules.config && access.hasAccess("config.view"),
            directory:
              org.modules.directory && access.hasAccess("directory.view"),
            forms: org.modules.forms && access.hasAccess("forms.view"),
            projects:
              org.modules.projects && access.hasAccess("projects.view"),
          }}
          teamManager={access.managedDepartmentIds.length > 0}
        />
        <SidebarInset className="min-w-0 px-10 py-4">
          <Header
            orgName={org.name}
            orgLogo={org.logoUrl}
            orgLogoBackground={org.logoBackground}
            orgTagline={org.tagline}
            user={{ name: profile.full_name, avatar: user.avatar }}
          />
          <main className="min-w-0">{children}</main>
        </SidebarInset>
      </SidebarProvider>
      {modal}
    </>
  );
}
