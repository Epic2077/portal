import { Suspense } from "react";
import { connection } from "next/server";

import { AutoRefresh } from "@/components/admin/auto-refresh";
import OrgBoardView from "@/components/org/org-board-view";
import { getOrgBoard } from "@/lib/data/org-board";
import { requireOrgModule } from "@/lib/org/current";

export default function OrgBoardPage() {
  return (
    <Suspense fallback={<OrgBoardSkeleton />}>
      <OrgBoard />
    </Suspense>
  );
}

async function OrgBoard() {
  // Live counts and "today" values: render per request, never at prerender.
  await connection();
  await requireOrgModule("board");
  const data = await getOrgBoard();

  return (
    <>
      {/* Keep the board and the overview numbers fresh while people stay on it. */}
      <AutoRefresh intervalMs={45000} />
      <OrgBoardView data={data} />
    </>
  );
}

function OrgBoardSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-12 animate-pulse rounded-lg bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
