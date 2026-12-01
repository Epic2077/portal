"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { AdminFormState } from "@/lib/admin/types";
import { getClaims } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const MESSAGES: Record<string, string> = {
  invite_not_found: "این لینک دعوت معتبر نیست.",
  invite_revoked: "این لینک دعوت لغو شده است.",
  invite_expired: "اعتبار این لینک دعوت تمام شده است.",
  invite_exhausted: "این لینک دعوت به حد مجاز استفاده رسیده است.",
  invite_email_mismatch: "این لینک برای ایمیل حساب شما صادر نشده است.",
  employee_code_taken:
    "کد پرسنلی این دعوت قبلاً ثبت شده است؛ با مدیر سازمان تماس بگیرید.",
  org_unavailable: "این سازمان در دسترس نیست.",
};

export async function acceptInvite(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const token = String(formData.get("token") ?? "").trim();
  if (!token) {
    return { error: "لینک دعوت معتبر نیست." };
  }

  const claims = await getClaims();
  if (!claims) {
    redirect(`/login?next=${encodeURIComponent(`/join/${token}`)}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_organization_invite", {
    p_token: token,
  });

  if (error) {
    console.error("acceptInvite failed", error);
    const key = Object.keys(MESSAGES).find((name) =>
      error.message.includes(name),
    );
    return {
      error: key ? MESSAGES[key] : "پذیرش دعوت انجام نشد. دوباره تلاش کنید.",
    };
  }

  const slug = (data as { slug?: string } | null)?.slug;
  revalidatePath("/orgs");
  revalidatePath("/");
  redirect(slug ? `/${slug}` : "/orgs");
}
