import { Suspense } from "react";
import { connection } from "next/server";

import EventsView from "@/components/admin/events/events-view";
import { getTodayIsoDate } from "@/components/shared/persian-calendar";
import { getAdminEvents } from "@/lib/data/admin-events";

export default function AdminEventsPage() {
  return (
    <Suspense fallback={<EventsSkeleton />}>
      <AdminEvents />
    </Suspense>
  );
}

async function AdminEvents() {
  // Relative "past / upcoming" labels depend on now; the loader also
  // re-checks org.events.manage and redirects when it is missing.
  await connection();
  const data = await getAdminEvents();

  return <EventsView data={data} todayIso={getTodayIsoDate()} />;
}

function EventsSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-12 animate-pulse rounded-lg bg-muted" />
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
