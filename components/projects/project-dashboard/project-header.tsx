import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { BriefcaseIcon, PlusIcon } from "lucide-react";
import Link from "next/link";

export default function ProjectHeader({ orgSlug }: { orgSlug: string }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <BriefcaseIcon className="size-5 text-primary" />
          پروژه‌ها
        </h1>
        <p className="mt-1 hidden max-w-2xl text-xs leading-6 text-muted-foreground sm:block">
          کارهای تیم را در یک جا ببینید؛ پروژه بسازید، تیم یا افراد را اضافه
          کنید و کارهای هر پروژه را با فیلترهای ساده دنبال کنید.
        </p>
      </div>
      <Link href={`/${orgSlug}/projects/new`} className={cn(buttonVariants())}>
        <PlusIcon className="size-3.5" />
        پروژه جدید
      </Link>
    </header>
  );
}
