import { ProjectsDashboardData } from "@/lib/projects/types";
import { FilterPanel } from "../adaptive-section";
import { FilterIcon, SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface ProjectFilterProps {
  data: ProjectsDashboardData;
  orgSlug: string;
}

export default function ProjectFilter({ data, orgSlug }: ProjectFilterProps) {
  return (
    <FilterPanel
      activeCount={
        (data.filters.q ? 1 : 0) +
        (data.filters.scope !== "visible" ? 1 : 0) +
        (data.filters.status !== "active" ? 1 : 0)
      }
    >
      <form
        method="get"
        action={`/${orgSlug}/projects`}
        className="flex flex-wrap items-end gap-2"
      >
        <label className="min-w-48 flex-1 space-y-1 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <SearchIcon className="size-3" />
            جستجو
          </span>
          <Input
            name="q"
            defaultValue={data.filters.q}
            placeholder="نام یا توضیح پروژه…"
            className="h-8"
          />
        </label>

        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <FilterIcon className="size-3" />
            دامنه
          </span>
          <select
            name="scope"
            defaultValue={data.filters.scope}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="visible">همه قابل مشاهده</option>
            <option value="member">عضو آن هستم</option>
            <option value="owner">ساخته‌شده توسط من</option>
          </select>
        </label>

        <label className="space-y-1 text-[10px] text-muted-foreground">
          <span>وضعیت</span>
          <select
            name="status"
            defaultValue={data.filters.status}
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="active">فعال</option>
            <option value="archived">بایگانی</option>
            <option value="all">همه</option>
          </select>
        </label>

        <Button type="submit" size="sm" className="h-8">
          اعمال فیلتر
        </Button>
        <Link
          href={`/${orgSlug}/projects`}
          className="pb-1.5 text-[10px] text-muted-foreground hover:text-foreground"
        >
          پاک کردن
        </Link>
      </form>
    </FilterPanel>
  );
}
