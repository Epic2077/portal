import { connection } from "next/server";
import { redirect } from "next/navigation";

import { OrgOnboardingWizard } from "@/components/onboarding/org-onboarding-wizard";
import { requireActiveOrganization } from "@/lib/auth/active-org";
import { getMyAccessForOrg } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function OnboardingPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  await connection();

  const { org: slug } = await params;
  const org = await requireActiveOrganization(slug);
  const access = await getMyAccessForOrg(org.id);

  if (access.scopes["org.manage"] !== "all") {
    redirect(`/${slug}`);
  }

  const supabase = await createClient(org.id);
  const { data } = await supabase
    .from("departments")
    .select("id, name")
    .order("name", { ascending: true });

  return (
    <OrgOnboardingWizard
      orgSlug={org.slug}
      initial={{
        name: org.name,
        website: org.website ?? "",
        industry: org.industry ?? "",
        description: org.description ?? "",
        tagline: org.tagline ?? "",
        logoUrl: org.logoUrl ?? "",
        logoBackground: org.logoBackground ?? "#f4f4f5",
        modules: org.modules,
        onboarded: Boolean(org.onboardedAt),
        teams: (data ?? []).map((team) => ({
          id: team.id,
          name: team.name,
        })),
      }}
    />
  );
}
