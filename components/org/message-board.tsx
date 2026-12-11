import { OrgBoardData } from "@/lib/data/org-board";
import { MessagesSquareIcon, PinIcon, ShieldCheckIcon } from "lucide-react";
import PostCard from "./postCard";
import { AdminForm } from "../admin/admin-form";
import { createOrgPost } from "@/app/[org]/org/actions";
import { Input } from "../ui/input";
import { adminFieldClass } from "@/lib/admin/styles";
import { ORG_BOARD_TAG_LABELS, ORG_BOARD_TAGS } from "@/lib/org/tags";

export default function MessageBoard({ data }: { data: OrgBoardData }) {
  return (
    <>
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <PinIcon className="size-4 text-amber-600" />
          <h2 className="text-sm font-semibold">پیام‌های سنجاق‌شده</h2>
        </div>
        {data.pinned.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-xs text-muted-foreground">
            هنوز پیامی سنجاق نشده است. مدیران سیستم می‌توانند پیام‌های مهم را
            سنجاق کنند.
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
              پیام برای همه کارکنان دیده می‌شود. سنجاق کردن در اختیار مدیران
              سیستم است.
            </p>
          </AdminForm>
        ) : (
          <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
            ثبت پیام روی برد سازمان فقط برای مدیران تیم، مدیرعامل و مدیران سیستم
            مجاز است. برای دریافت دسترسی با مالک سامانه تماس بگیرید.
          </p>
        )}
      </section>
    </>
  );
}
