import Link from "next/link";
import { BarChart3Icon, ListTodoIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export function JobsNavigation({
  orgSlug,
  active,
}: {
  orgSlug: string;
  active: "tasks" | "analytics";
}) {
  const tabs = [
    {
      id: "tasks" as const,
      label: "کارهای من",
      href: `/${orgSlug}/tasks`,
      icon: ListTodoIcon,
    },
    {
      id: "analytics" as const,
      label: "تحلیل کارها",
      href: `/${orgSlug}/tasks?view=analytics`,
      icon: BarChart3Icon,
    },
  ];

  return (
    <nav
      role="tablist"
      aria-label="بخش کارها"
      className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-xl border bg-muted/30 p-1"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const selected = active === tab.id;

        return (
          <Link
            key={tab.id}
            href={tab.href}
            role="tab"
            aria-selected={selected}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[10px] font-medium transition-colors",
              selected
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
