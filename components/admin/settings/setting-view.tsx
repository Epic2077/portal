import { connection } from "next/server";

import { getMyAccessForOrg } from "@/lib/auth/permissions";
import { getOrgSettings } from "@/lib/data/admin-org-settings";
import Logo from "@/components/shared/logo";

import { PaletteIcon } from "lucide-react";
import { OrgDangerZone } from "../org-danger-zone";
import LogoUpload from "./logo-upload";

import OrgSettingForm from "./org-setting-form";
import OrgFeatures from "./org-features";
import OrgAccess from "./org-access";
import OnboardingButton from "./onboarding-button";

export default async function SettingsView() {
  await connection();

  const org = await getOrgSettings();
  const access = await getMyAccessForOrg(org.id);
  const canManageAccess = access.scopes["permissions.manage"] !== "none";
  const logo = org.logoUrl ?? "/logo/logo.png";

  return (
    <div className="space-y-6">
      <Logo
        org={org}
        logo={logo}
        subText="پیش‌نمایش لوگو، رنگ پشت لوگو و زیرعنوان فعلی"
        className="flex-wrap rounded-xl border bg-card p-4"
      />

      <LogoUpload org={org} />

      {/* org settings form */}
      <OrgSettingForm org={org} />

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <PaletteIcon className="size-3.5" />
        لوگوی پیش‌فرض همان نشان پورتال است؛ برای برند اختصاصی، نشانی تصویر
        سازمان را وارد کنید.
      </p>

      {/* org features */}
      <OrgFeatures org={org} />

      {/* org access section */}
      <OrgAccess canManageAccess={canManageAccess} org={org} />

      {/* first page setting */}
      {/* <FirstPageSetting org={org} /> */}

      {org.onboardedAt ? null : (
        // onboarding button
        <OnboardingButton org={org} />
      )}

      <OrgDangerZone
        slug={org.slug}
        orgName={org.name}
        canDelete={org.canDelete}
      />
    </div>
  );
}
