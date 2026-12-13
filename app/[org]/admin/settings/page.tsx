import { Suspense } from "react";

import SettingsView from "@/components/admin/settings/setting-view";
import { SettingsSkeleton } from "@/components/skeleton/skeletons";

export default function OrgSettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsView />
    </Suspense>
  );
}
