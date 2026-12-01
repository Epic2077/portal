import { ROLE_LABELS } from "@/lib/auth/roles";

/** Fixed tag catalogue for org board messages (mirrors the SQL check). */
export const ORG_BOARD_TAGS = [
  "urgent",
  "new",
  "manager",
  "ceo",
  "admin",
  "owner",
  "employee",
] as const;

export type OrgBoardTag = (typeof ORG_BOARD_TAGS)[number];

export const ORG_BOARD_TAG_LABELS: Record<OrgBoardTag, string> = {
  urgent: "فوری",
  new: "جدید",
  manager: ROLE_LABELS.manager,
  ceo: ROLE_LABELS.ceo,
  admin: ROLE_LABELS.admin,
  owner: ROLE_LABELS.owner,
  employee: ROLE_LABELS.employee,
};

export function isOrgBoardTag(
  value: string | null | undefined,
): value is OrgBoardTag {
  return ORG_BOARD_TAGS.includes(value as OrgBoardTag);
}
