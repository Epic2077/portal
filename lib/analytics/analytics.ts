import { getProjectActivityMemberFilterValue } from "../projects/analytics";
import { ProjectActivityAnalyticsData } from "../projects/types";

export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) {
    return `${hours.toLocaleString("fa-IR")} ساعت و ${minutes.toLocaleString("fa-IR")} دقیقه`;
  }
  if (minutes > 0) {
    return `${minutes.toLocaleString("fa-IR")} دقیقه`;
  }
  return `${remainder.toLocaleString("fa-IR")} ثانیه`;
}

export function createReportHref(
  orgSlug: string,
  data: ProjectActivityAnalyticsData,
) {
  const query = new URLSearchParams({
    period: data.filters.period,
    date: data.filters.date,
    scope: data.filters.scope,
    member: getProjectActivityMemberFilterValue(
      data.selectedMemberId,
      data.viewerId,
    ),
  });
  return `/${orgSlug}/tasks/analytics/print?${query.toString()}`;
}
