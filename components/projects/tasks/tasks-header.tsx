import { ListTodoIcon } from "lucide-react";
import Link from "next/link";

interface taskHeaderProps {
  orgSlug: string;
}

export default function TaskHeader({ orgSlug }: taskHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <ListTodoIcon className="size-5 text-primary" />
          کارهای من
        </h1>
        <p className="mt-1 hidden max-w-2xl text-xs leading-6 text-muted-foreground sm:block">
          همه کارهای پروژه‌ها در یک لیست؛ با فیلتر وضعیت، اولویت، مهلت و پروژه.
          مدیرها می‌توانند کارهای تیم و مدیرعامل همه کارها را ببیند.
        </p>
      </div>
      <Link
        href={`/${orgSlug}/projects`}
        className="text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        بازگشت به پروژه‌ها
      </Link>
    </header>
  );
}
