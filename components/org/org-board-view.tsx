import {
  Building2Icon,
  CalendarClockIcon,
  MessagesSquareIcon,
  PinIcon,
  PinOffIcon,
  ShieldCheckIcon,
  UtensilsIcon,
  UsersRoundIcon,
  WifiIcon,
} from "lucide-react";

import {
  createOrgPost,
  deleteOrgPost,
  toggleOrgPostPin,
} from "@/app/[org]/org/actions";
import { AdminForm } from "@/components/admin/admin-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import KpiCard from "@/components/admin/daily/KPICard";
import { EventCountdown } from "@/components/org/event-countdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminFieldClass } from "@/lib/admin/styles";
import type { OrgBoardData, OrgBoardPost } from "@/lib/data/org-board";
import {
  ORG_BOARD_TAGS,
  ORG_BOARD_TAG_LABELS,
  type OrgBoardTag,
} from "@/lib/org/tags";
import { cn } from "@/lib/utils";

const TAG_STYLES: Record<OrgBoardTag, string> = {
  urgent: "border-red-500/30 bg-red-500/10 text-red-700",
  new: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
  manager: "border-primary/30 bg-primary/10 text-primary",
  ceo: "border-primary/30 bg-primary/10 text-primary",
  admin: "border-border bg-muted text-foreground",
  owner: "border-amber-500/30 bg-amber-500/10 text-amber-700",
  employee: "border-border bg-muted text-muted-foreground",
};

function formatCount(value: number): string {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function formatPostDate(value: string): string {
  return new Intl.DateTimeFormat("fa-IR-u-nu-latn", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

function formatEventDate(value: string): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

function PostActions({
  post,
  canPost,
  canManage,
}: {
  post: OrgBoardPost;
  canPost: boolean;
  canManage: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {canManage ? (
        <AdminForm action={toggleOrgPostPin} hideSubmit className="inline-flex">
          <input type="hidden" name="id" value={post.id} />
          <input
            type="hidden"
            name="pinned"
            value={post.isPinned ? "true" : "false"}
          />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            className="h-7 gap-1 px-2 text-[11px]"
          >
            {post.isPinned ? (
              <PinOffIcon className="size-3" />
            ) : (
              <PinIcon className="size-3" />
            )}
            {post.isPinned ? "برداشتن سنجاق" : "سنجاق"}
          </Button>
        </AdminForm>
      ) : null}

      {(post.isMine && canPost && !post.isPinned) || canManage ? (
        <AdminForm action={deleteOrgPost} hideSubmit className="inline-flex">
          <input type="hidden" name="id" value={post.id} />
          <ConfirmSubmit message="این پیام از برد سازمان حذف شود؟">
            حذف
          </ConfirmSubmit>
        </AdminForm>
      ) : null}
    </div>
  );
}

function TagBadge({ tag }: { tag: OrgBoardTag }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium",
        TAG_STYLES[tag],
      )}
    >
      {ORG_BOARD_TAG_LABELS[tag]}
    </span>
  );
}

function PostCard({
  post,
  canPost,
  canManage,
}: {
  post: OrgBoardPost;
  canPost: boolean;
  canManage: boolean;
}) {
  return (
    <article
      className={cn(
        "rounded-xl border bg-card p-4",
        post.isPinned &&
          "border-amber-300/70 bg-amber-50/40 dark:bg-amber-950/20",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold leading-6">
            {post.isPinned ? (
              <PinIcon className="me-1 inline size-3.5 text-amber-600" />
            ) : null}
            {post.title}
          </h3>
          {post.tag ? <TagBadge tag={post.tag} /> : null}
        </div>
        <PostActions post={post} canPost={canPost} canManage={canManage} />
      </div>
      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-foreground/90">
        {post.body}
      </p>
      <p className="mt-3 text-[11px] text-muted-foreground">
        {post.authorName}
        {post.isMine ? " (شما)" : ""} · {formatPostDate(post.createdAt)}
      </p>
    </article>
  );
}

function SetupHint() {
  return (
    <div className="rounded-xl border border-dashed bg-muted/20 p-6 text-sm">
      <p className="font-medium">برد سازمان هنوز فعال نشده است.</p>
      <p className="mt-1 text-xs text-muted-foreground">
        مهاجرت <code>20261130120000_org_board.sql</code> را اعمال کنید تا
        پیام‌های سنجاق‌شده و برد فعال شوند.
      </p>
    </div>
  );
}

export default function OrgBoardView({ data }: { data: OrgBoardData }) {
  return (
    <div className="space-y-6">
      <header className="border-b pb-4">
        <h1 className="text-lg font-bold tracking-tight">برد سازمان</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          نمای کلی مجموعه و پیام‌های سنجاق‌شده. این صفحه برای همه کارکنان قابل
          مشاهده است.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          icon={<UsersRoundIcon className="size-3.5" />}
          label="کارکنان فعال"
          value={formatCount(data.stats.employees)}
        />
        <KpiCard
          icon={<Building2Icon className="size-3.5" />}
          label="تیم‌ها"
          value={formatCount(data.stats.teams)}
        />
        <KpiCard
          icon={<UtensilsIcon className="size-3.5" />}
          label="رزرو ناهار امروز"
          value={formatCount(data.stats.lunchToday)}
        />
        <KpiCard
          icon={<MessagesSquareIcon className="size-3.5" />}
          label="سفارش سرویس امروز"
          value={formatCount(data.stats.ordersToday)}
        />
        <KpiCard
          icon={<WifiIcon className="size-3.5" />}
          label="کانفیگ‌های فعال"
          value={formatCount(data.stats.activeConfigs)}
        />
      </div>

      {data.events.main ? (
        <section className="overflow-hidden rounded-2xl border border-primary/30 bg-linear-to-bl from-primary/15 via-primary/5 to-transparent p-5">
          <div className="flex items-center gap-2 text-[11px] font-medium text-primary">
            <CalendarClockIcon className="size-4" />
            رویداد اصلی سازمان
          </div>
          <h2 className="mt-2 text-xl font-bold leading-8">
            {data.events.main.title}
          </h2>
          {data.events.main.description ? (
            <p className="mt-1 max-w-2xl whitespace-pre-line text-sm leading-6 text-foreground/90">
              {data.events.main.description}
            </p>
          ) : null}
          <p className="mt-2 text-[11px] text-muted-foreground">
            {formatEventDate(data.events.main.startsAt)}
          </p>
          <div className="mt-4">
            <EventCountdown startsAt={data.events.main.startsAt} />
          </div>
        </section>
      ) : null}

      {data.events.others.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">رویدادهای پیش رو</h2>
          <div className="space-y-2">
            {data.events.others.map((event) => (
              <div
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{event.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatEventDate(event.startsAt)}
                  </p>
                </div>
                <EventCountdown startsAt={event.startsAt} compact />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {!data.available ? (
        <SetupHint />
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <PinIcon className="size-4 text-amber-600" />
              <h2 className="text-sm font-semibold">پیام‌های سنجاق‌شده</h2>
            </div>
            {data.pinned.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
                هنوز پیامی سنجاق نشده است. مدیران سیستم می‌توانند پیام‌های مهم
                را سنجاق کنند.
              </p>
            ) : (
              <div className="space-y-3">
                {data.pinned.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    canPost={data.canPost}
                    canManage={data.canManage}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <MessagesSquareIcon className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">پیام‌های تازه</h2>
            </div>
            {data.posts.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
                هنوز پیامی روی برد ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-3">
                {data.posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    canPost={data.canPost}
                    canManage={data.canManage}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">پیام تازه</h2>
            </div>
            {data.canPost ? (
              <AdminForm
                action={createOrgPost}
                submitLabel="ثبت روی برد"
                className="space-y-3"
              >
                <Input
                  name="title"
                  placeholder="عنوان کوتاه (مثلاً: جلسه عمومی هفته آینده)"
                  maxLength={120}
                  required
                />
                <textarea
                  name="body"
                  rows={3}
                  maxLength={4000}
                  required
                  placeholder="متن پیام…"
                  className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
                <label className="block space-y-1 text-xs">
                  <span className="text-muted-foreground">برچسب پیام</span>
                  <select
                    name="tag"
                    defaultValue="new"
                    className={`${adminFieldClass} max-w-56 text-xs`}
                  >
                    {ORG_BOARD_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {ORG_BOARD_TAG_LABELS[tag]}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="text-[11px] text-muted-foreground">
                  پیام برای همه کارکنان دیده می‌شود. سنجاق کردن در اختیار
                  مدیران سیستم است.
                </p>
              </AdminForm>
            ) : (
              <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                ثبت پیام روی برد سازمان فقط برای مدیران تیم، مدیرعامل و مدیران
                سیستم مجاز است. برای دریافت دسترسی با مالک سامانه تماس بگیرید.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
