import { Suspense } from "react";
import { connection } from "next/server";

import { JobsAnalyticsView } from "@/components/projects/jobs-analytics-view";
import { MyTasksView } from "@/components/projects/my-tasks-view";
import {
  getMyTasks,
  getProjectActivityAnalytics,
} from "@/lib/data/projects";
import { normalizeProjectActivityFilters } from "@/lib/projects/analytics";
import {
  isProjectPriority,
  type MyTasksFilters,
} from "@/lib/projects/types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseFilters(
  params: Record<string, string | string[] | undefined>,
): MyTasksFilters {
  const status = one(params.status);
  const priority = one(params.priority);
  const due = one(params.due);
  const scope = one(params.scope);

  return {
    q: one(params.q).trim().slice(0, 120),
    status:
      status === "open" ||
      status === "all" ||
      status === "todo" ||
      status === "doing" ||
      status === "done"
        ? status
        : "all",
    priority: isProjectPriority(priority) ? priority : "all",
    due:
      due === "overdue" ||
      due === "today" ||
      due === "week" ||
      due === "none"
        ? due
        : "any",
    project: (() => {
      const project = one(params.project);
      return UUID.test(project) ? project : "all";
    })(),
    scope:
      scope === "team" || scope === "all" ? scope : "me",
  };
}

export default function MyTasksPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<MyTasksSkeleton />}>
      <MyTasksRoute params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function MyTasksRoute({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: SearchParams;
}) {
  await connection();
  const [{ org }, raw] = await Promise.all([params, searchParams]);
  if (one(raw.view) === "analytics") {
    const data = await getProjectActivityAnalytics(
      normalizeProjectActivityFilters({
        period: raw.period,
        date: raw.date,
        scope: raw.scope,
        member: raw.member,
      }),
    );
    return <JobsAnalyticsView data={data} orgSlug={org} />;
  }

  const data = await getMyTasks(parseFilters(raw));

  return <MyTasksView data={data} orgSlug={org} />;
}

function MyTasksSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="h-20 animate-pulse rounded-2xl bg-muted" />
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
