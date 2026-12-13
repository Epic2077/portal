import { Suspense } from "react";
import { connection } from "next/server";

import { AutoRefresh } from "@/components/admin/auto-refresh";
import OrgBoardView from "@/components/org/org-board-view";
import { getOrgBoard } from "@/lib/data/org-board";
import { requireOrgModule } from "@/lib/org/current";
import { OrgBoardSkeleton } from "@/components/skeleton/skeletons";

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
