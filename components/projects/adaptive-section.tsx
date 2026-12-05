"use client";

import { ChevronDownIcon, SlidersHorizontalIcon } from "lucide-react";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

/**
 * Full info card on desktop, collapsible summary on mobile. Keeps the work
 * dashboard from stacking several tall panels on a phone.
 */
export function AdaptiveSection({
  title,
  description,
  badge,
  children,
  className,
  defaultOpen = false,
}: {
  title: string;
  description?: string;
  badge?: string | number;
  children: React.ReactNode;
  className?: string;
  defaultOpen?: boolean;
}) {
  const isMobile = useIsMobile();

  if (!isMobile) {
    return (
      <section className={cn("rounded-2xl border bg-card p-4", className)}>
        <header className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          {badge !== undefined ? (
            <span className="rounded-full bg-muted px-1.5 text-[9px] text-muted-foreground">
              {badge}
            </span>
          ) : null}
        </header>
        {description ? (
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {description}
          </p>
        ) : null}
        <div className={description ? "mt-3" : "mt-2"}>{children}</div>
      </section>
    );
  }

  return (
    <details
      className={cn(
        "group overflow-hidden rounded-2xl border bg-card",
        className,
      )}
      open={defaultOpen || undefined}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-3 text-xs font-semibold [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        <span className="min-w-0 flex-1">
          <span className="block">{title}</span>
          {description ? (
            <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">
              {description}
            </span>
          ) : null}
        </span>
        {badge !== undefined ? (
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-normal text-muted-foreground">
            {badge}
          </span>
        ) : null}
      </summary>
      <div className="border-t p-3">{children}</div>
    </details>
  );
}

/** Desktop filter card; on mobile the filters collapse behind one summary row. */
export function FilterPanel({
  children,
  activeCount,
}: {
  children: React.ReactNode;
  activeCount?: number;
}) {
  const isMobile = useIsMobile();

  if (!isMobile) {
    return <div className="rounded-2xl border bg-card p-3">{children}</div>;
  }

  return (
    <details className="group overflow-hidden rounded-2xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-3 text-xs font-semibold [&::-webkit-details-marker]:hidden">
        <SlidersHorizontalIcon className="size-3.5 text-muted-foreground" />
        <span className="flex-1">فیلترها</span>
        {activeCount ? (
          <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-medium text-primary">
            {activeCount} فعال
          </span>
        ) : null}
        <ChevronDownIcon className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t p-3">{children}</div>
    </details>
  );
}
