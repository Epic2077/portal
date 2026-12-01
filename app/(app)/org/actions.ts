"use server";

import { revalidatePath } from "next/cache";

import type { AdminFormState } from "@/lib/admin/types";
import { requireCapability } from "@/lib/auth/permissions";
import { isOrgBoardTag } from "@/lib/org/tags";
import { createClient } from "@/lib/supabase/server";

function field(formData: FormData, name: string, maxLength: number): string {
  return String(formData.get(name) ?? "")
    .trim()
    .slice(0, maxLength);
}

function refreshBoard() {
  revalidatePath("/org");
  revalidatePath("/directory");
}

export async function createOrgPost(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const access = await requireCapability("org.board.post");

  const title = field(formData, "title", 120);
  const body = field(formData, "body", 4000);
  const rawTag = field(formData, "tag", 20);
  const tag = isOrgBoardTag(rawTag) ? rawTag : null;

  if (title.length < 2) {
    return { error: "عنوان پیام باید حداقل ۲ نویسه باشد." };
  }
  if (body.length < 2) {
    return { error: "متن پیام را وارد کنید." };
  }

  const supabase = await createClient();
  const base = { author_id: access.userId, title, body };
  const first = tag
    ? await supabase.from("org_board_posts").insert({ ...base, tag })
    : await supabase.from("org_board_posts").insert(base);

  // Before the tags migration the column is missing; retry without it.
  const { error } =
    first.error?.code === "42703" && tag
      ? await supabase.from("org_board_posts").insert(base)
      : first;

  if (error) {
    console.error("createOrgPost failed", error);
    return { error: "ثبت پیام انجام نشد. دسترسی یا اتصال را بررسی کنید." };
  }

  refreshBoard();
  return { ok: "پیام روی برد ثبت شد." };
}

export async function toggleOrgPostPin(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const access = await requireCapability("org.board.view");
  if (access.scopes["org.board.manage"] !== "all") {
    return { error: "سنجاق کردن پیام‌ها فقط با دسترسی مدیریت برد ممکن است." };
  }

  const id = field(formData, "id", 40);
  if (!id) {
    return { error: "شناسه پیام معتبر نیست." };
  }

  const pinned = formData.get("pinned") === "true";
  const supabase = await createClient();
  const { error } = await supabase
    .from("org_board_posts")
    .update({
      is_pinned: !pinned,
      pinned_at: pinned ? null : new Date().toISOString(),
      pinned_by: pinned ? null : access.userId,
    })
    .eq("id", id);

  if (error) {
    console.error("toggleOrgPostPin failed", error);
    return { error: "تغییر وضعیت سنجاق انجام نشد." };
  }

  refreshBoard();
  return { ok: pinned ? "سنجاق برداشته شد." : "پیام سنجاق شد." };
}

export async function deleteOrgPost(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const access = await requireCapability("org.board.view");

  const id = field(formData, "id", 40);
  if (!id) {
    return { error: "شناسه پیام معتبر نیست." };
  }

  const supabase = await createClient();
  const { data: post, error: readError } = await supabase
    .from("org_board_posts")
    .select("author_id, is_pinned")
    .eq("id", id)
    .maybeSingle();

  if (readError || !post) {
    return { error: "پیام پیدا نشد." };
  }

  const canManage = access.scopes["org.board.manage"] === "all";
  if (post.author_id !== access.userId && !canManage) {
    return { error: "اجازه حذف این پیام را ندارید." };
  }
  if (post.is_pinned && !canManage) {
    return { error: "پیام سنجاق‌شده را فقط مدیر برد می‌تواند حذف کند." };
  }

  const { error } = await supabase
    .from("org_board_posts")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("deleteOrgPost failed", error);
    return { error: "حذف پیام انجام نشد." };
  }

  refreshBoard();
  return { ok: "پیام حذف شد." };
}
