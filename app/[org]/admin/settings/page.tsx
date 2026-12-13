import { Suspense } from "react";

import SettingsView from "@/components/admin/settings/setting-view";

export default function OrgSettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsView />
    </Suspense>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted/50" />
      <div className="h-24 animate-pulse rounded-xl bg-muted/50" />
      <div className="h-64 animate-pulse rounded-xl bg-muted/50" />
    </div>
  );
}
