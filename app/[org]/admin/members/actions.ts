"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { AdminFormState } from "@/lib/admin/types";
import {
  currentOrganizationId,
  orgBasePath,
  revalidateOrg,
} from "@/lib/auth/org-path";
import { getMyAccess } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

const ASSIGNABLE_ROLES = ["employee", "manager", "ceo", "admin"] as const;

const TargetSchema = z.object({
  userId: z.string().uuid(),
});

const RoleSchema = TargetSchema.extend({
  role: z.enum(ASSIGNABLE_ROLES),
});

const StatusSchema = TargetSchema.extend({
  status: z.enum(["active", "suspended"]),
});

const InviteSchema = z.object({
  role: z.enum(ASSIGNABLE_ROLES),
  email: z
    .string()
    .trim()
    .max(160)
    .refine(
      (value) => value === "" || z.string().email().safeParse(value).success,
      "ایمیل معتبر نیست.",
    ),
  employeeCode: z.string().trim().max(40),
  maxUses: z.coerce.number().int().min(1).max(500),
  expiresInDays: z.coerce.number().int().min(1).max(30),
});

export type MemberActionState = AdminFormState;

async function manageContext() {
  const access = await getMyAccess();
  if (access.scopes["org.members.manage"] !== "all") {
    return { error: "برای مدیریت اعضا دسترسی کامل لازم است." } as const;
  }

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    return { error: "سازمان فعال مشخص نیست." } as const;
  }

  return { access, organizationId } as const;
}

/** Shared guards for the three member mutations. */
async function resolveTarget(
  organizationId: string,
  userId: string,
  actorId: string,
  actorIsOwner: boolean,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select("user_id, role, status")
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("resolveTarget failed", error);
    return { error: "عضویت پیدا نشد." } as const;
  }

  if (!data) {
    return { error: "عضویت پیدا نشد." } as const;
  }

  if (data.user_id === actorId) {
    return { error: "عضویت خودتان را از این صفحه تغییر ندهید." } as const;
  }

  if (data.role === "owner" && !actorIsOwner) {
    return { error: "فقط مالک سازمان می‌تواند عضویت مالک را تغییر دهد." } as const;
  }

  return { member: data, supabase } as const;
}

export async function updateMemberRole(
  _state: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const context = await manageContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const parsed = RoleSchema.safeParse({
    userId: formData.get("userId"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: "نقش انتخابی معتبر نیست." };
  }

  const target = await resolveTarget(
    context.organizationId,
    parsed.data.userId,
    context.access.userId,
    context.access.isOwner,
  );
  if ("error" in target) {
    return { error: target.error };
  }

  const { error } = await target.supabase
    .from("organization_members")
    .update({ role: parsed.data.role })
    .eq("organization_id", context.organizationId)
    .eq("user_id", parsed.data.userId);

  if (error) {
    console.error("updateMemberRole failed", error);
    return { error: "تغییر نقش ذخیره نشد." };
  }

  await revalidateOrg();
  return { ok: "نقش عضو به‌روز شد." };
}

export async function setMemberStatus(
  _state: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const context = await manageContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const parsed = StatusSchema.safeParse({
    userId: formData.get("userId"),
    status: formData.get("status"),
  });
  if (!parsed.success) {
    return { error: "وضعیت انتخابی معتبر نیست." };
  }

  const target = await resolveTarget(
    context.organizationId,
    parsed.data.userId,
    context.access.userId,
    context.access.isOwner,
  );
  if ("error" in target) {
    return { error: target.error };
  }

  const { error } = await target.supabase
    .from("organization_members")
    .update({ status: parsed.data.status })
    .eq("organization_id", context.organizationId)
    .eq("user_id", parsed.data.userId);

  if (error) {
    console.error("setMemberStatus failed", error);
    return { error: "وضعیت عضو ذخیره نشد." };
  }

  await revalidateOrg();
  return {
    ok: parsed.data.status === "active" ? "عضویت فعال شد." : "عضویت تعلیق شد.",
  };
}

export async function removeMember(
  _state: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const context = await manageContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const parsed = TargetSchema.safeParse({ userId: formData.get("userId") });
  if (!parsed.success) {
    return { error: "عضو انتخابی معتبر نیست." };
  }

  const target = await resolveTarget(
    context.organizationId,
    parsed.data.userId,
    context.access.userId,
    context.access.isOwner,
  );
  if ("error" in target) {
    return { error: target.error };
  }

  const { error } = await target.supabase
    .from("organization_members")
    .delete()
    .eq("organization_id", context.organizationId)
    .eq("user_id", parsed.data.userId);

  if (error) {
    console.error("removeMember failed", error);
    return { error: "حذف عضو انجام نشد." };
  }

  await revalidateOrg();
  return { ok: "عضو از سازمان حذف شد." };
}

export async function createInvite(
  _state: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const access = await getMyAccess();
  if (access.scopes["org.members.invite"] !== "all") {
    return { error: "برای ساخت لینک دعوت دسترسی کامل لازم است." };
  }

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    return { error: "سازمان فعال مشخص نیست." };
  }

  const parsed = InviteSchema.safeParse({
    role: formData.get("role"),
    email: formData.get("email") ?? "",
    employeeCode: formData.get("employeeCode") ?? "",
    maxUses: formData.get("maxUses") ?? 1,
    expiresInDays: formData.get("expiresInDays") ?? 7,
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "اطلاعات دعوت معتبر نیست.",
    };
  }

  // The raw token is shown once; only its md5 digest is stored (in SQL).
  const token = randomBytes(24).toString("base64url");

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_organization_invite", {
    p_token: token,
    p_role: parsed.data.role,
    p_email: parsed.data.email || null,
    p_employee_code: parsed.data.employeeCode || null,
    p_max_uses: parsed.data.maxUses,
    p_expires_in_days: parsed.data.expiresInDays,
  });

  if (error) {
    console.error("createInvite failed", error);
    if (error.message.includes("invite_role_invalid")) {
      return { error: "نقش انتخابی برای دعوت مجاز نیست." };
    }
    if (error.message.includes("forbidden")) {
      return { error: "برای ساخت لینک دعوت دسترسی ندارید." };
    }
    return { error: "ساخت لینک دعوت انجام نشد." };
  }

  await revalidateOrg();
  const base = await orgBasePath();
  redirect(
    `${base}/admin/users?view=members&invite=${encodeURIComponent(token)}`,
  );
}

export async function revokeInvite(
  _state: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const access = await getMyAccess();
  if (access.scopes["org.members.invite"] !== "all") {
    return { error: "برای لغو لینک دعوت دسترسی کامل لازم است." };
  }

  const parsed = z
    .object({ inviteId: z.string().uuid() })
    .safeParse({ inviteId: formData.get("inviteId") });
  if (!parsed.success) {
    return { error: "لینک دعوت معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_organization_invite", {
    p_id: parsed.data.inviteId,
  });

  if (error) {
    console.error("revokeInvite failed", error);
    return { error: "لغو لینک دعوت انجام نشد." };
  }

  await revalidateOrg();
  return { ok: "لینک دعوت لغو شد." };
}
