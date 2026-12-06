"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { AdminFormState } from "@/lib/admin/types";
import { generateAvailableEmployeeCode } from "@/lib/auth/employee-code";
import { getClaims } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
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

const TOKEN_FORMAT = /^[A-Za-z0-9_-]{32,128}$/;

const SignupSchema = z
  .object({
    token: z
      .string()
      .trim()
      .regex(TOKEN_FORMAT, "لینک دعوت معتبر نیست."),
    fullName: z
      .string()
      .trim()
      .min(3, "نام و نام خانوادگی را کامل وارد کنید.")
      .max(80, "نام و نام خانوادگی طولانی است."),
    username: z
      .string()
      .trim()
      .min(3, "نام کاربری باید حداقل ۳ نویسه باشد.")
      .max(60, "نام کاربری طولانی است.")
      .regex(
        /^[A-Za-z0-9._-]+$/,
        "نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط باشد.",
      ),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("نشانی ایمیل معتبر نیست.")
      .max(160, "نشانی ایمیل طولانی است."),
    password: z
      .string()
      .min(8, "رمز عبور باید حداقل ۸ نویسه باشد.")
      .max(72, "رمز عبور طولانی است."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "تکرار رمز عبور مطابقت ندارد.",
    path: ["confirmPassword"],
  });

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

/**
 * Creates an account from an invite link and joins the org in one step.
 *
 * The visitor has no session, so the invite row is read with the service-role
 * client (the token is the only credential). `accept_organization_invite()`
 * still runs last and stays the authoritative check, and it sets the org
 * membership role from the invite.
 */
export async function registerWithInvite(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  // The sign-up form is only rendered for visitors without a session; a signed-in
  // visitor must use «پیوستن به سازمان» instead of creating a second account.
  const claims = await getClaims();
  if (claims) {
    return { error: "شما وارد شده‌اید؛ با دکمه «پیوستن به سازمان» عضو شوید." };
  }

  const parsed = SignupSchema.safeParse({
    token: formData.get("token"),
    fullName: formData.get("full_name"),
    username: formData.get("username"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirm_password"),
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      error:
        issue && issue.code !== "invalid_type"
          ? issue.message
          : "اطلاعات واردشده معتبر نیست.",
    };
  }

  const { token, fullName, username, email, password } = parsed.data;
  const admin = createAdminClient();

  const { data: invite, error: inviteError } = await admin
    .from("organization_invites")
    .select(
      "id, organization_id, role, email, employee_code, max_uses, uses, expires_at, revoked_at",
    )
    .eq("token_hash", createHash("md5").update(token).digest("hex"))
    .maybeSingle();

  if (inviteError) {
    console.error("registerWithInvite invite lookup failed", inviteError);
    return { error: "بررسی لینک دعوت ممکن نشد. دوباره تلاش کنید." };
  }
  if (!invite) {
    return { error: "این لینک دعوت معتبر نیست." };
  }
  if (invite.revoked_at) {
    return { error: "این لینک دعوت لغو شده است." };
  }
  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return { error: "اعتبار این لینک دعوت تمام شده است." };
  }
  if (invite.uses >= invite.max_uses) {
    return { error: "این لینک دعوت به حد مجاز استفاده رسیده است." };
  }

  const { data: org } = await admin
    .from("organizations")
    .select("id, slug, status")
    .eq("id", invite.organization_id)
    .maybeSingle();

  if (!org || org.status !== "active") {
    return { error: "این سازمان در دسترس نیست." };
  }

  if (invite.email && invite.email !== email) {
    return {
      error:
        "این دعوت به نشانی دیگری صادر شده است؛ همان ایمیلی را وارد کنید که دعوت برایش آمده است.",
    };
  }

  const { data: emailTaken } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .limit(1);

  if (emailTaken?.length) {
    return {
      error:
        "این ایمیل از قبل حساب دارد؛ از صفحه ورود وارد شوید و همین لینک دعوت را باز کنید.",
    };
  }

  const { data: usernameTaken } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .limit(1);

  if (usernameTaken?.length) {
    return { error: "این نام کاربری قبلاً انتخاب شده است." };
  }

  // Every new account gets a staff code: the invite's pinned code when the admin
  // set one, otherwise a freshly generated, unused code. The admin can change it
  // later from «کاربران».
  const employeeCode =
    invite.employee_code ?? (await generateAvailableEmployeeCode());

  const { data: codeTaken } = await admin
    .from("profiles")
    .select("id")
    .eq("employee_code", employeeCode)
    .limit(1);

  if (codeTaken?.length) {
    return { error: MESSAGES.employee_code_taken };
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "employee" },
    user_metadata: {
      username,
      full_name: fullName,
      employee_code: employeeCode,
    },
  });

  if (createError) {
    console.error("registerWithInvite createUser failed", createError);
    if (/username_key|username/i.test(createError.message)) {
      return { error: "این نام کاربری قبلاً انتخاب شده است." };
    }
    if (/email/i.test(createError.message)) {
      return {
        error:
          "این ایمیل از قبل حساب دارد؛ از صفحه ورود وارد شوید و همین لینک دعوت را باز کنید.",
      };
    }
    return { error: "ساخت حساب انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید." };
  }

  const userId = created.user?.id;
  if (!userId) {
    return { error: "حساب ساخته شد اما شناسه کاربر دریافت نشد. با مدیر تماس بگیرید." };
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      full_name: fullName,
      email,
      employee_code: employeeCode,
      role: "employee",
      is_active: true,
      // The account owner picked this password; no forced change on first login.
      must_change_password: false,
    })
    .eq("id", userId);

  if (profileError) {
    console.error("registerWithInvite profile failed", profileError);
    await admin.auth.admin.deleteUser(userId);
    return { error: "ساخت پروفایل انجام نشد. دوباره تلاش کنید." };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    console.error("registerWithInvite signIn failed", signInError);
    return {
      error:
        "حساب شما ساخته شد اما ورود خودکار انجام نشد؛ از صفحه ورود با همین نام کاربری وارد شوید.",
    };
  }

  const { data, error } = await supabase.rpc("accept_organization_invite", {
    p_token: token,
  });

  if (error) {
    console.error("registerWithInvite acceptInvite failed", error);
    const key = Object.keys(MESSAGES).find((name) =>
      error.message.includes(name),
    );
    return {
      error: key
        ? `${MESSAGES[key]} حساب شما ساخته شد؛ برای پیوستن دوباره تلاش کنید.`
        : "حساب شما ساخته شد اما پیوستن به سازمان انجام نشد؛ دوباره تلاش کنید.",
    };
  }

  const slug = (data as { slug?: string } | null)?.slug;
  revalidatePath("/orgs");
  revalidatePath("/");
  redirect(slug ? `/${slug}` : "/orgs");
}
