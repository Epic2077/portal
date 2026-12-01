import "server-only";

import { redirect } from "next/navigation";

import { currentOrganizationId, orgBasePath } from "@/lib/auth/org-path";
import { getMyAccess } from "@/lib/auth/permissions";
import { toAppRole, type AppRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export type MemberStatus = "active" | "suspended" | "invited";

export type OrgMemberRow = {
  userId: string;
  username: string;
  fullName: string;
  employeeCode: string | null;
  department: string | null;
  role: AppRole;
  status: MemberStatus;
  joinedAt: string | null;
  isSelf: boolean;
};

export type OrgInviteRow = {
  id: string;
  role: AppRole;
  email: string | null;
  employeeCode: string | null;
  maxUses: number;
  uses: number;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
  isExpired: boolean;
};

export type AdminMembersData = {
  /** `org.members.manage` — view, re-role, suspend, remove. */
  canManage: boolean;
  /** `org.members.invite` — create and revoke invite links. */
  canInvite: boolean;
  /** Only owners may re-role, suspend or remove an owner. */
  actorIsOwner: boolean;
  members: OrgMemberRow[];
  invites: OrgInviteRow[];
};

/**
 * Members and invite links of the current org. Row visibility is enforced by
 * RLS (`org.members.manage` / `org.members.invite`); a holder of only the
 * invite capability gets invites and no member list.
 */
export async function getAdminMembers(): Promise<AdminMembersData> {
  const access = await getMyAccess();
  const canManage = access.scopes["org.members.manage"] === "all";
  const canInvite = access.scopes["org.members.invite"] === "all";

  if (!canManage && !canInvite) {
    redirect((await orgBasePath()) || "/orgs");
  }

  const organizationId = await currentOrganizationId();
  if (!organizationId) {
    redirect("/orgs");
  }

  return {
    canManage,
    canInvite,
    actorIsOwner: access.isOwner,
    members: canManage ? await loadMembers(organizationId, access.userId) : [],
    invites: canInvite ? await loadInvites(organizationId) : [],
  };
}

async function loadMembers(
  organizationId: string,
  actorId: string,
): Promise<OrgMemberRow[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_members")
    .select("user_id, role, status, employee_code, joined_at, department_id")
    .eq("organization_id", organizationId)
    .order("joined_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to load organization members: ${error.message}`);
  }

  const rows = data ?? [];
  const userIds = rows.map((row) => row.user_id);

  const { data: profiles, error: profileError } = userIds.length
    ? await supabase
        .from("profiles")
        .select("id, username, full_name")
        .in("id", userIds)
    : { data: [], error: null };

  if (profileError) {
    throw new Error(`Failed to load member profiles: ${profileError.message}`);
  }

  const departmentIds = Array.from(
    new Set(
      rows
        .map((row) => row.department_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const { data: departments } = departmentIds.length
    ? await supabase
        .from("departments")
        .select("id, name")
        .eq("organization_id", organizationId)
        .in("id", departmentIds)
    : { data: [] };

  const profileById = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile]),
  );
  const departmentById = new Map(
    (departments ?? []).map((department) => [department.id, department.name]),
  );

  return rows.map((row) => {
    const profile = profileById.get(row.user_id);
    return {
      userId: row.user_id,
      username: profile?.username ?? "—",
      fullName: profile?.full_name ?? "کاربر ناشناس",
      employeeCode: row.employee_code,
      department: row.department_id
        ? (departmentById.get(row.department_id) ?? null)
        : null,
      role: toAppRole(row.role),
      status: row.status as MemberStatus,
      joinedAt: row.joined_at,
      isSelf: row.user_id === actorId,
    };
  });
}

async function loadInvites(organizationId: string): Promise<OrgInviteRow[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_invites")
    .select(
      "id, role, email, employee_code, max_uses, uses, expires_at, revoked_at, created_at",
    )
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(`Failed to load invites: ${error.message}`);
  }

  const now = Date.now();

  return (data ?? []).map((row) => ({
    id: row.id,
    role: toAppRole(row.role),
    email: row.email,
    employeeCode: row.employee_code,
    maxUses: row.max_uses,
    uses: row.uses,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
    isExpired: new Date(row.expires_at).getTime() <= now,
  }));
}
