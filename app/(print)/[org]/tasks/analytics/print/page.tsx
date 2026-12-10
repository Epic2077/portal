import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowRightIcon } from "lucide-react";

import { JobsAnalyticsPrintSheet } from "@/components/projects/jobs-analytics-print-sheet";
import { PrintButton } from "@/components/forms/print-button";
import { buttonVariants } from "@/components/ui/button";
import { getActiveOrganization } from "@/lib/auth/active-org";
import { getProjectActivityAnalytics } from "@/lib/data/projects";
import {
  getProjectActivityMemberFilterValue,
  normalizeProjectActivityFilters,
} from "@/lib/projects/analytics";
import { cn } from "@/lib/utils";
import { requireOrgModule } from "@/lib/org/current";

export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function JobsAnalyticsPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: SearchParams;
}) {
  await connection();
  await requireOrgModule("projects");
  const [{ org: slug }, raw] = await Promise.all([params, searchParams]);
  const [org, data] = await Promise.all([
    getActiveOrganization(slug),
    getProjectActivityAnalytics(
      normalizeProjectActivityFilters({
        period: raw.period,
        date: raw.date,
        scope: raw.scope,
        member: raw.member,
      }),
    ),
  ]);

  if (!org) notFound();

  const query = new URLSearchParams({
    period: data.filters.period,
    date: data.filters.date,
    scope: data.filters.scope,
    member: getProjectActivityMemberFilterValue(
      data.selectedMemberId,
      data.viewerId,
    ),
  });
  const printedAt = new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date());

  return (
    <div>
      <div className="print-toolbar">
        <Link
          href={`/${slug}/analytics?${query.toString()}`}
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          <ArrowRightIcon className="size-3.5" />
          بازگشت به تحلیل کارها
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">
            برای ذخیره PDF، در پنجره چاپ «Save as PDF» را انتخاب کنید.
          </span>
          <PrintButton />
        </div>
      </div>

      <JobsAnalyticsPrintSheet
        data={data}
        org={{
          name: org.name,
          logoUrl: org.logoUrl,
          logoBackground: org.logoBackground,
          tagline: org.tagline,
        }}
        printedAt={printedAt}
      />
    </div>
  );
}
