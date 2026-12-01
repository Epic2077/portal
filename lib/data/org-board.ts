import "server-only";

import { getTodayIsoDate } from "@/components/shared/persian-calendar";
import { requireCapability } from "@/lib/auth/permissions";
import { currentOrganizationId } from "@/lib/auth/org-path";
import { isMissingRelation } from "@/lib/data/errors";
import { isOrgBoardTag, type OrgBoardTag } from "@/lib/org/tags";
import { createAdminClient } from "@/lib/supabase/admin";

export type OrgBoardPost = {
  id: string;
  title: string;
  body: string;
  tag: OrgBoardTag | null;
  isPinned: boolean;
  authorId: string;
  authorName: string;
  isMine: boolean;
  createdAt: string;
};

export type OrgBoardStats = {
  employees: number;
  teams: number;
  lunchToday: number;
  ordersToday: number;
  activeConfigs: number;
};

export type OrgEvent = {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  isMain: boolean;
};

export type OrgBoardData = {
  /** False until the org-board migration has been applied. */
  available: boolean;
  /** True when the viewer may write new messages. */
  canPost: boolean;
  /** True when the viewer may pin, unpin and delete other people's posts. */
  canManage: boolean;
  stats: OrgBoardStats;
  pinned: OrgBoardPost[];
  posts: OrgBoardPost[];
  /** False until the org-events migration has been applied. */
  eventsAvailable: boolean;
  events: {
    main: OrgEvent | null;
    others: OrgEvent[];
  };
};

const POST_LIMIT = 30;
const RECENT_LIMIT = 6;

type PostRow = {
  id: string;
  author_id: string;
  title: string;
  body: string;
  tag?: string | null;
  is_pinned: boolean;
  created_at: string;
};

/**
 * Overview numbers + notice board for the «سازمان» landing page.
 *
 * Counts use the service role because profiles and the history tables are
 * scoped by RLS; only aggregates leave the server. The posts themselves are
 * gated by `org.board.view` (capability check) and by the table's RLS.
 */
export async function getOrgBoard(): Promise<OrgBoardData> {
  const access = await requireCapability("org.board.view");
  const admin = createAdminClient();
  const today = getTodayIsoDate();

  const canPost = access.scopes["org.board.post"] !== "none";
  const canManage = access.scopes["org.board.manage"] === "all";
  const orgId = await currentOrganizationId();

  if (!orgId) {
    return {
      available: false,
      canPost,
      canManage,
      stats: {
        employees: 0,
        teams: 0,
        lunchToday: 0,
        ordersToday: 0,
        activeConfigs: 0,
      },
      pinned: [],
      posts: [],
      eventsAvailable: false,
      events: { main: null, others: [] },
    };
  }

  const [employees, teams, lunch, orders, configs] = await Promise.all([
    admin
      .from("organization_members")
      .select("user_id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "active"),
    admin
      .from("departments")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId),
    admin
      .from("lunch_reservations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("service_date", today),
    admin
      .from("service_orders")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("service_date", today),
    admin
      .from("v2ray_configs")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "active"),
  ]);

  const stats: OrgBoardStats = {
    employees: employees.count ?? 0,
    teams: teams.count ?? 0,
    lunchToday: lunch.count ?? 0,
    ordersToday: orders.count ?? 0,
    activeConfigs: configs.count ?? 0,
  };

  const nowIso = new Date().toISOString();
  const { data: eventRows, error: eventError } = await admin
    .from("org_events")
    .select("id, title, description, starts_at, is_main")
    .eq("organization_id", orgId)
    .order("starts_at", { ascending: true });

  const eventsAvailable = !eventError || !isMissingRelation(eventError);
  const events: OrgBoardData["events"] = { main: null, others: [] };

  if (eventsAvailable && eventRows) {
    const mappedEvents: OrgEvent[] = eventRows.map((event) => ({
      id: event.id,
      title: event.title,
      description: event.description,
      startsAt: event.starts_at,
      isMain: event.is_main,
    }));

    events.main = mappedEvents.find((event) => event.isMain) ?? null;
    events.others = mappedEvents
      .filter((event) => !event.isMain && event.startsAt >= nowIso)
      .slice(0, 4);
  }

  const taggedResult = await admin
    .from("org_board_posts")
    .select("id, author_id, title, body, tag, is_pinned, created_at")
    .eq("organization_id", orgId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(POST_LIMIT);

  // Until the tags migration lands the column is missing; keep the board up
  // and simply render messages without a tag.
  const postsResult =
    taggedResult.error?.code === "42703"
      ? await admin
          .from("org_board_posts")
          .select("id, author_id, title, body, is_pinned, created_at")
          .eq("organization_id", orgId)
          .order("is_pinned", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(POST_LIMIT)
      : taggedResult;

  const { data: rows, error } = postsResult;

  // Degrade gracefully until the migration is applied.
  if (error) {
    if (isMissingRelation(error)) {
      return {
        available: false,
        canPost,
        canManage,
        stats,
        pinned: [],
        posts: [],
        eventsAvailable,
        events,
      };
    }
    throw new Error(`Failed to load the org board: ${error.message}`);
  }

  const posts = (rows ?? []) as PostRow[];
  const authorIds = [...new Set(posts.map((post) => post.author_id))];
  const authorNames = new Map<string, string>();

  if (authorIds.length > 0) {
    const { data: people } = await admin
      .from("profiles")
      .select("id, full_name")
      .in("id", authorIds);

    for (const person of people ?? []) {
      authorNames.set(person.id, person.full_name);
    }
  }

  const mapped: OrgBoardPost[] = posts.map((post) => ({
    id: post.id,
    title: post.title,
    body: post.body,
    tag: isOrgBoardTag(post.tag) ? post.tag : null,
    isPinned: post.is_pinned,
    authorId: post.author_id,
    authorName: authorNames.get(post.author_id) ?? "همکار",
    isMine: post.author_id === access.userId,
    createdAt: post.created_at,
  }));

  return {
    available: true,
    canPost,
    canManage,
    stats,
    pinned: mapped.filter((post) => post.isPinned),
    posts: mapped.filter((post) => !post.isPinned).slice(0, RECENT_LIMIT),
    eventsAvailable,
    events,
  };
}
