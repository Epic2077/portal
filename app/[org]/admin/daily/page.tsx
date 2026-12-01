import { Suspense } from "react";

import DailyView from "@/components/admin/daily/DailyView";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * `searchParams` is a request-time value, so it stays inside the Suspense
 * boundary: the page shell can prerender and DailyView suspends on the URL.
 */
export default function DailyLunchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<DailySkeleton />}>
      <DailyView searchParams={searchParams} />
    </Suspense>
  );
}

function DailySkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-12 animate-pulse rounded-lg bg-muted" />
      <div className="h-8 w-2/3 animate-pulse rounded-lg bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
