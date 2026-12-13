import {
  ArchiveIcon,
  BriefcaseIcon,
  ListTodoIcon,
  UsersIcon,
} from "lucide-react";
import { StatsDisclosure } from "../stats-disclosure";
import StatCard from "./stat-card";
import { ProjectsDashboardData } from "@/lib/projects/types";

interface ProjectStatsProp {
  data: ProjectsDashboardData;
}

export default function ProjectStats({ data }: ProjectStatsProp) {
  return (
    <StatsDisclosure>
      <section className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard
          label="پروژه‌های فعال"
          value={data.stats.active}
          hint="در دسترس شما"
          icon={<BriefcaseIcon className="size-3.5" />}
          tone="bg-primary/10 text-primary"
        />
        <StatCard
          label="ساخته‌شده توسط من"
          value={data.stats.owned}
          hint="پروژه‌هایی که مدیریت می‌کنید"
          icon={<UsersIcon className="size-3.5" />}
          tone="bg-sky-100 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
        />
        <StatCard
          label="کارهای باز من"
          value={data.stats.openTasks}
          hint="کارهایی که به شما سپرده شده"
          icon={<ListTodoIcon className="size-3.5" />}
          tone="bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
        />
        <StatCard
          label="بایگانی"
          value={data.stats.archived}
          hint="پروژه‌های پایان‌یافته"
          icon={<ArchiveIcon className="size-3.5" />}
          tone="bg-muted text-muted-foreground"
        />
      </section>
    </StatsDisclosure>
  );
}
