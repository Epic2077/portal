import {
  Building2Icon,
  MessagesSquareIcon,
  PinIcon,
  PinOffIcon,
  UtensilsIcon,
  UsersRoundIcon,
  WifiIcon,
} from "lucide-react";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AdminForm } from "@/components/admin/admin-form";
import KpiCard from "@/components/admin/daily/KPICard";
import { Button } from "@/components/ui/button";

import {} from "@/lib/org/tags";
import { formatCount } from "@/lib/format";

import { deleteOrgPost, toggleOrgPostPin } from "@/app/[org]/org/actions";
import type { OrgBoardData, OrgBoardPost } from "@/lib/data/org-board";

import EventCards from "./enent-cards";
import MessageBoard from "./message-board";

export function PostActions({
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

      {/* events */}
      <EventCards data={data.events} />

      {!data.available ? <SetupHint /> : <MessageBoard data={data} />}
    </div>
  );
}
