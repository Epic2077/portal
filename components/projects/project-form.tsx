"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  Loader2Icon,
  SearchIcon,
  SparklesIcon,
  UserPlusIcon,
  UsersRoundIcon,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminFormState } from "@/lib/admin/types";
import { createProject } from "@/lib/projects/actions";
import {
  PROJECT_COLORS,
  PROJECT_ICONS,
  type ProjectFormOptions,
} from "@/lib/projects/types";
import { cn } from "@/lib/utils";

const textareaClass =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm leading-6 outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ProjectForm({
  options,
  viewerId,
  orgSlug,
}: {
  options: ProjectFormOptions;
  viewerId: string;
  orgSlug: string;
}) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(
    createProject,
    undefined,
  );

  const [color, setColor] = useState<string>(PROJECT_COLORS[0].value);
  const [icon, setIcon] = useState<string>(PROJECT_ICONS[0]);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [userIds, setUserIds] = useState<string[]>([]);
  const [peopleQuery, setPeopleQuery] = useState("");

  const people = options.people
    .filter((person) => person.id !== viewerId)
    .filter((person) => {
      const needle = peopleQuery.trim().toLocaleLowerCase("fa");
      if (!needle) return true;
      return `${person.fullName} ${person.department ?? ""}`
        .toLocaleLowerCase("fa")
        .includes(needle);
    });

  function toggleTeam(id: string) {
    setTeamIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  function toggleUser(id: string) {
    setUserIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  return (
    <form
      action={formAction}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <input type="hidden" name="color" value={color} />
      <input type="hidden" name="icon" value={icon} />
      <input type="hidden" name="team_ids" value={JSON.stringify(teamIds)} />
      <input type="hidden" name="user_ids" value={JSON.stringify(userIds)} />

      <div className="space-y-5">
        <section className="space-y-4 rounded-2xl border bg-card p-4">
          <div>
            <h2 className="text-sm font-semibold">۱. اطلاعات پروژه</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              یک نام کوتاه و روشن انتخاب کنید؛ جزئیات را بعداً هم می‌توانید
              ویرایش کنید.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="name" className="text-xs font-medium">
              نام پروژه <span className="text-destructive">*</span>
            </label>
            <Input
              id="name"
              name="name"
              required
              maxLength={120}
              placeholder="مثلاً راه‌اندازی پورتال مشتریان"
              className="h-9"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="description" className="text-xs font-medium">
              توضیح کوتاه
            </label>
            <textarea
              id="description"
              name="description"
              rows={3}
              maxLength={2000}
              placeholder="هدف پروژه در چند خط…"
              className={textareaClass}
            />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium">رنگ پروژه</span>
            <div className="flex flex-wrap gap-2">
              {PROJECT_COLORS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setColor(option.value)}
                  className={cn(
                    "size-7 rounded-full border-2 transition-transform hover:scale-110",
                    color === option.value
                      ? "border-foreground ring-2 ring-ring/30"
                      : "border-transparent",
                  )}
                  style={{ backgroundColor: option.value }}
                  aria-label={option.label}
                  aria-pressed={color === option.value}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="flex items-center gap-1 text-xs font-medium">
              <SparklesIcon className="size-3.5 text-muted-foreground" />
              آیکون
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PROJECT_ICONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setIcon(option)}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg border text-base transition-colors",
                    icon === option
                      ? "border-primary/60 bg-primary/10 ring-2 ring-primary/15"
                      : "bg-background hover:bg-muted",
                  )}
                  aria-label={`آیکون ${option}`}
                  aria-pressed={icon === option}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border bg-card p-4">
          <div>
            <h2 className="text-sm font-semibold">۲. دسترسی و اعضا</h2>
            <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
              می‌توانید چند تیم کامل یا چند نفر را انتخاب کنید. مدیران تیم‌ها
              پروژه‌های اعضای تیم خود را می‌بینند و مدیرعامل همه پروژه‌ها را.
            </p>
          </div>

          <div className="rounded-xl border bg-muted/10 p-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold">
              <UsersRoundIcon className="size-3.5 text-primary" />
              افزودن کل تیم
              {teamIds.length > 0 ? (
                <span className="rounded-full bg-primary/10 px-1.5 text-[9px] text-primary">
                  {teamIds.length} تیم
                </span>
              ) : null}
            </h3>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              همه اعضای تیم انتخاب‌شده به پروژه دسترسی پیدا می‌کنند.
            </p>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {options.teams.map((team) => {
                const active = teamIds.includes(team.id);
                return (
                  <label
                    key={team.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors",
                      active
                        ? "border-primary/50 bg-primary/5"
                        : "bg-background hover:bg-muted/40",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleTeam(team.id)}
                      className="size-3.5 accent-primary"
                    />
                    <span className="min-w-0 flex-1 truncate">{team.name}</span>
                    <span className="text-[9px] text-muted-foreground">
                      {team.memberCount} نفر
                    </span>
                  </label>
                );
              })}
              {options.teams.length === 0 ? (
                <p className="text-[10px] text-muted-foreground">
                  هنوز تیمی تعریف نشده است.
                </p>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl border bg-muted/10 p-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold">
              <UserPlusIcon className="size-3.5 text-primary" />
              افزودن افراد
              {userIds.length > 0 ? (
                <span className="rounded-full bg-primary/10 px-1.5 text-[9px] text-primary">
                  {userIds.length} نفر
                </span>
              ) : null}
            </h3>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              فقط این افراد، مستقل از تیم، پروژه را می‌بینند.
            </p>

            <div className="relative mt-2">
              <SearchIcon className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={peopleQuery}
                onChange={(event) => setPeopleQuery(event.target.value)}
                placeholder="جستجوی نام یا واحد…"
                className="h-8 pr-7 text-xs"
              />
            </div>

            <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-0.5">
              {people.map((person) => {
                const active = userIds.includes(person.id);
                return (
                  <label
                    key={person.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors",
                      active
                        ? "border-primary/50 bg-primary/5"
                        : "bg-background hover:bg-muted/40",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleUser(person.id)}
                      className="size-3.5 accent-primary"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{person.fullName}</span>
                      <span className="block text-[9px] text-muted-foreground">
                        {person.department ?? "بدون واحد"}
                      </span>
                    </span>
                  </label>
                );
              })}
              {people.length === 0 ? (
                <p className="py-3 text-center text-[10px] text-muted-foreground">
                  موردی پیدا نشد.
                </p>
              ) : null}
            </div>
          </div>
        </section>

        {state?.error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {state.error}
          </p>
        ) : null}
      </div>

      <aside className="space-y-4">
        <div className="rounded-2xl border bg-card p-4">
          <h2 className="text-sm font-semibold">خلاصه دسترسی</h2>
          <ul className="mt-3 space-y-2 text-[11px] leading-5 text-muted-foreground">
            <li className="flex items-center justify-between gap-2">
              <span>شما (سازنده)</span>
              <CheckCircle2Icon className="size-3.5 text-emerald-600" />
            </li>
            <li className="flex items-center justify-between gap-2">
              <span>تیم‌های کامل</span>
              <span className="font-medium text-foreground">
                {teamIds.length}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span>افراد</span>
              <span className="font-medium text-foreground">
                {userIds.length}
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-dashed bg-muted/20 p-4 text-[11px] leading-6 text-muted-foreground">
          <p className="font-medium text-foreground">پس از ساخت چه می‌شود؟</p>
          <p className="mt-1">
            بلافاصله یک لیست کار ساده در پروژه ساخته می‌شود؛ کار اضافه کنید،
            مسئول و مهلت بگذارید و پیشرفت را ببینید. برد کانبان در فاز بعدی
            اضافه می‌شود.
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Link
            href={`/${orgSlug}/projects`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            <ArrowRightIcon className="size-3.5" />
            بازگشت
          </Link>
          <Button type="submit" disabled={pending} className="gap-1.5">
            {pending ? (
              <Loader2Icon className="size-3.5 animate-spin" />
            ) : (
              <CheckCircle2Icon className="size-3.5" />
            )}
            {pending ? "در حال ساخت…" : "ساخت پروژه"}
          </Button>
        </div>
      </aside>
    </form>
  );
}
