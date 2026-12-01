"use server";

import { revalidateOrg } from "@/lib/auth/org-path";

import type { AdminFormState } from "@/lib/admin/types";
import { requireFullCapability } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Iran has no DST since 2022, so a fixed offset is safe for wall-clock input. */
const TEHRAN_OFFSET = "+03:30";

function field(formData: FormData, name: string, maxLength: number): string {
  return String(formData.get(name) ?? "")
    .trim()
    .slice(0, maxLength);
}

function parseStartsAt(
  formData: FormData,
): { iso: string } | { error: string } {
  const date = field(formData, "event_date", 10);
  const time = field(formData, "event_time", 5);

  if (!DATE.test(date)) {
    return { error: "تاریخ رویداد را انتخاب کنید." };
  }
  if (!TIME.test(time)) {
    return { error: "ساعت رویداد را به شکل HH:mm وارد کنید." };
  }

  const parsed = new Date(`${date}T${time}:00${TEHRAN_OFFSET}`);
  if (Number.isNaN(parsed.getTime())) {
    return { error: "تاریخ یا ساعت رویداد معتبر نیست." };
  }

  return { iso: parsed.toISOString() };
}

async function refreshEvents() {
  await revalidateOrg();
}

export async function saveOrgEvent(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const access = await requireFullCapability("org.events.manage");

  const id = field(formData, "id", 40);
  const title = field(formData, "title", 120);
  const description = field(formData, "description", 4000);
  const startsAt = parseStartsAt(formData);

  if (title.length < 2) {
    return { error: "عنوان رویداد باید حداقل ۲ نویسه باشد." };
  }
  if ("error" in startsAt) {
    return { error: startsAt.error };
  }

  const supabase = await createClient();

  if (id) {
    const { error } = await supabase
      .from("org_events")
      .update({
        title,
        description: description || null,
        starts_at: startsAt.iso,
      })
      .eq("id", id);

    if (error) {
      console.error("saveOrgEvent update failed", error);
      return { error: "ذخیره رویداد انجام نشد." };
    }

    await refreshEvents();
    return { ok: "رویداد به‌روزرسانی شد." };
  }

  const { error } = await supabase.from("org_events").insert({
    title,
    description: description || null,
    starts_at: startsAt.iso,
    created_by: access.userId,
  });

  if (error) {
    console.error("saveOrgEvent insert failed", error);
    return { error: "افزودن رویداد انجام نشد." };
  }

  await refreshEvents();
  return { ok: "رویداد اضافه شد." };
}

export async function setMainOrgEvent(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireFullCapability("org.events.manage");

  const id = field(formData, "id", 40);
  if (!id) {
    return { error: "شناسه رویداد معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_main_org_event", { p_id: id });

  if (error) {
    console.error("setMainOrgEvent failed", error);
    return { error: "تعیین رویداد اصلی انجام نشد." };
  }

  await refreshEvents();
  return { ok: "رویداد اصلی تغییر کرد." };
}

export async function deleteOrgEvent(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireFullCapability("org.events.manage");

  const id = field(formData, "id", 40);
  if (!id) {
    return { error: "شناسه رویداد معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("org_events").delete().eq("id", id);

  if (error) {
    console.error("deleteOrgEvent failed", error);
    return { error: "حذف رویداد انجام نشد." };
  }

  await refreshEvents();
  return { ok: "رویداد حذف شد." };
}
