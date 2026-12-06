"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { AdminFormState } from "@/lib/admin/types";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;

export async function createOrganization(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireUser();

  const name = String(formData.get("name") ?? "")
    .trim()
    .slice(0, 120);
  const slug = String(formData.get("slug") ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 40);

  if (name.length < 2) {
    return { error: "نام سازمان باید حداقل ۲ نویسه باشد." };
  }
  if (!SLUG.test(slug)) {
    return {
      error:
        "نشانی سازمان باید ۳ تا ۴۰ کاراکتر انگلیسی، عدد یا خط تیره باشد و با حرف یا عدد شروع شود.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_organization", {
    p_name: name,
    p_slug: slug,
  });

  if (error) {
    console.error("createOrganization failed", error);
    if (error.message.includes("org_limit_reached")) {
      return {
        error:
          "هر کاربر فقط می‌تواند یک سازمان رایگان بسازد. برای سازمان بیشتر با پشتیبانی تماس بگیرید.",
      };
    }
    if (error.message.includes("org_slug_taken")) {
      return { error: "این نشانی قبلاً برای سازمان دیگری ثبت شده است." };
    }
    if (error.message.includes("org_slug_invalid")) {
      return { error: "نشانی سازمان معتبر نیست." };
    }
    return { error: "ساخت سازمان انجام نشد. دوباره تلاش کنید." };
  }

  const created = data as { slug?: string } | null;
  revalidatePath("/orgs");
  revalidatePath("/");
  // New orgs start with the onboarding questionnaire (company → features →
  // brand → teams/invites) and can skip it at any point.
  redirect(created?.slug ? `/${created.slug}/onboarding` : "/orgs");
}
