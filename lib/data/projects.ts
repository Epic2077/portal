import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import {
  addDaysToIsoDate,
  getTodayIsoDate,
} from "@/components/shared/persian-calendar";
import { currentOrganizationId } from "@/lib/auth/org-path";
import { getMyAccess } from "@/lib/auth/permissions";
import { toAppRole } from "@/lib/auth/roles";
import { isMissingRelation } from "@/lib/data/errors";
import {
  PROJECT_PRIORITY_RANK,
  PROJECT_PRIORITY_LABELS,
  PROJECT_TASK_STATUS_LABELS,
  toProjectPriority,
  toProjectTaskStatus,
  type MyTasksData,
  type MyTasksFilters,
  type ProjectColumn,
  type ProjectDetail,
  type ProjectActiveTimer,
  type ProjectFormOptions,
  type ProjectMemberEntry,
  type ProjectPersonOption,
  type ProjectPersonPreview,
  type ProjectSummary,
  type ProjectTaskActivityItem,
  type ProjectTaskAttachment,
  type ProjectTaskCollaborationData,
  type ProjectTaskCommentPreview,
  type ProjectTaskComment,
  type ProjectTaskMentionNotification,
  type ProjectActivityAnalyticsData,
  type ProjectActivityEvent,
  type ProjectActivityFilters,
  type ProjectActivityPersonRef,
  type ProjectActivityTimeEntry,
  type HrDailyReport,
  type HrMissedDeadline,
  type ProjectTimerPickerData,
  type ProjectTaskItem,
  type ProjectTaskAssignee,
  type ProjectTeamOption,
  type ProjectsDashboardData,
  type ProjectsFilters,
} from "@/lib/projects/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getProjectActivityRange } from "@/lib/projects/analytics";
import {
  buildHrDailyReport,
  daysLateFrom,
  type HrTaskInfo,
} from "@/lib/projects/analytics";
import type { Database, Json } from "@/lib/supabase/types";

type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
type MemberRow = Database["public"]["Tables"]["project_members"]["Row"];
type TaskRow = Database["public"]["Tables"]["project_tasks"]["Row"];
type TaskMemberRow =
  Database["public"]["Tables"]["project_task_members"]["Row"];
type TaskTimeRow =
  Database["public"]["Tables"]["project_task_time_entries"]["Row"];
type TaskEventRow = Database["public"]["Tables"]["project_task_events"]["Row"];
type TaskCommentRow =
  Database["public"]["Tables"]["project_task_comments"]["Row"];
type TaskCommentMentionRow =
  Database["public"]["Tables"]["project_task_comment_mentions"]["Row"];
type TaskAttachmentRow =
  Database["public"]["Tables"]["project_task_attachments"]["Row"];
type ProjectColumnRow = Database["public"]["Tables"]["project_columns"]["Row"];
type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY_UUID = "00000000-0000-0000-0000-000000000000";

type OrgDirectory = {
  people: ProjectPersonOption[];
  teams: ProjectTeamOption[];
  byId: Map<string, { fullName: string; department: string | null }>;
  membersByUser: Map<string, { departmentId: string | null; role: string }>;
  departmentNameById: Map<string, string>;
  memberCountByDepartment: Map<string, number>;
};

const EMPTY_DIRECTORY: OrgDirectory = {
  people: [],
  teams: [],
  byId: new Map(),
  membersByUser: new Map(),
  departmentNameById: new Map(),
  memberCountByDepartment: new Map(),
};

const STATUS_RANK = { todo: 0, doing: 1, done: 2 } as const;

async function requireProjectsAccess() {
  const access = await getMyAccess();
  if (!access.hasAccess("projects.view")) {
    redirect("/");
  }
  return access;
}

async function loadActiveProjectTimer(
  supabase: ServerSupabaseClient,
  userId: string,
): Promise<{ available: boolean; activeTimer: ProjectActiveTimer | null }> {
  const { data: timer, error } = await supabase
    .from("project_task_time_entries")
    .select("task_id, project_id, started_at")
    .eq("user_id", userId)
    .is("stopped_at", null)
    .maybeSingle();

  if (isMissingRelation(error)) {
    return { available: false, activeTimer: null };
  }
  if (error) {
    throw new Error(`Failed to load active project timer: ${error.message}`);
  }
  if (!timer) {
    return { available: true, activeTimer: null };
  }
  if (!timer.project_id) {
    throw new Error("Active project timer is missing its project.");
  }

  const [taskResult, projectResult] = await Promise.all([
    supabase
      .from("project_tasks")
      .select("id, title")
      .eq("id", timer.task_id)
      .maybeSingle(),
    supabase
      .from("projects")
      .select("id, name")
      .eq("id", timer.project_id)
      .maybeSingle(),
  ]);

  if (taskResult.error) {
    throw new Error(`Failed to load active timer task: ${taskResult.error.message}`);
  }
  if (projectResult.error) {
    throw new Error(
      `Failed to load active timer project: ${projectResult.error.message}`,
    );
  }
  if (!taskResult.data || !projectResult.data) {
    throw new Error("Active project timer references an inaccessible task or project.");
  }

  return {
    available: true,
    activeTimer: {
      taskId: taskResult.data.id,
      taskTitle: taskResult.data.title,
      projectId: projectResult.data.id,
      projectName: projectResult.data.name,
      startedAt: timer.started_at,
    },
  };
}

/** Active org members + teams, read server-side for pickers and names. */
const loadOrgDirectory = cache(async (): Promise<OrgDirectory> => {
  const organizationId = await currentOrganizationId();
  if (!organizationId) return EMPTY_DIRECTORY;

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("loadOrgDirectory: service role unavailable", error);
    return EMPTY_DIRECTORY;
  }

  const [membersResult, departmentsResult, profilesResult] = await Promise.all([
    admin
      .from("organization_members")
      .select("user_id, department_id, role, status")
      .eq("organization_id", organizationId)
      .eq("status", "active"),
    admin
      .from("departments")
      .select("id, name")
      .eq("organization_id", organizationId)
      .order("name", { ascending: true }),
    admin
      .from("profiles")
      .select("id, full_name, department, role, is_active")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  if (membersResult.error || departmentsResult.error || profilesResult.error) {
    console.error(
      "loadOrgDirectory failed",
      membersResult.error ?? departmentsResult.error ?? profilesResult.error,
    );
    return EMPTY_DIRECTORY;
  }

  const members = membersResult.data ?? [];
  const departments = departmentsResult.data ?? [];
  const profiles = profilesResult.data ?? [];

  const departmentNameById = new Map(
    departments.map((department) => [department.id, department.name]),
  );
  const memberCountByDepartment = new Map<string, number>();
  const membersByUser = new Map<
    string,
    { departmentId: string | null; role: string }
  >();

  for (const member of members) {
    membersByUser.set(member.user_id, {
      departmentId: member.department_id,
      role: member.role,
    });
    if (member.department_id) {
      memberCountByDepartment.set(
        member.department_id,
        (memberCountByDepartment.get(member.department_id) ?? 0) + 1,
      );
    }
  }

  const byId = new Map<
    string,
    { fullName: string; department: string | null }
  >();
  const people: ProjectPersonOption[] = [];

  for (const profile of profiles) {
    const membership = membersByUser.get(profile.id);
    if (!membership) continue;

    const department =
      (membership.departmentId
        ? departmentNameById.get(membership.departmentId)
        : null) ??
      profile.department ??
      null;

    byId.set(profile.id, { fullName: profile.full_name, department });
    people.push({
      id: profile.id,
      fullName: profile.full_name,
      department,
      role: toAppRole(membership.role),
    });
  }

  const teams: ProjectTeamOption[] = departments.map((department) => ({
    id: department.id,
    name: department.name,
    memberCount: memberCountByDepartment.get(department.id) ?? 0,
  }));

  return {
    people,
    teams,
    byId,
    membersByUser,
    departmentNameById,
    memberCountByDepartment,
  };
});

function projectMembersPeople(
  projectId: string,
  memberRows: MemberRow[],
  directory: OrgDirectory,
): { previews: ProjectPersonPreview[]; count: number; teamNames: string[] } {
  const userIds = new Set<string>();
  const teamIds: string[] = [];

  for (const row of memberRows) {
    if (row.project_id !== projectId) continue;
    if (row.user_id) userIds.add(row.user_id);
    if (row.department_id) teamIds.push(row.department_id);
  }

  for (const teamId of teamIds) {
    for (const [userId, membership] of directory.membersByUser) {
      if (membership.departmentId === teamId) {
        userIds.add(userId);
      }
    }
  }

  const previews: ProjectPersonPreview[] = [...userIds].slice(0, 4).map(
    (id) => ({
      id,
      fullName: directory.byId.get(id)?.fullName ?? "کاربر",
    }),
  );

  const teamNames = teamIds
    .map((id) => directory.departmentNameById.get(id))
    .filter((name): name is string => Boolean(name));

  return { previews, count: userIds.size, teamNames };
}

function toProjectSummary(
  row: ProjectRow,
  memberRows: MemberRow[],
  directory: OrgDirectory,
  taskCounts: Map<string, { total: number; done: number }>,
): ProjectSummary {
  const members = projectMembersPeople(row.id, memberRows, directory);
  const counts = taskCounts.get(row.id) ?? { total: 0, done: 0 };

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: row.color,
    icon: row.icon,
    status: row.status,
    createdById: row.created_by,
    createdByName: row.created_by
      ? (directory.byId.get(row.created_by)?.fullName ?? null)
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
    memberCount: members.count,
    teamNames: members.teamNames,
    people: members.previews,
    taskTotal: counts.total,
    taskDone: counts.done,
  };
}

type TaskMetadata = {
  workflowAvailable: boolean;
  columns: ProjectColumn[];
  columnsById: Map<string, ProjectColumn>;
  membersByTaskId: Map<string, TaskMemberRow[]>;
  timeEntriesByTaskId: Map<string, TaskTimeRow[]>;
};

function defaultProjectColumns(): ProjectColumn[] {
  return (["todo", "doing", "done"] as const).map((status, position) => ({
    id: status,
    name: PROJECT_TASK_STATUS_LABELS[status],
    status,
    position,
    isDefault: true,
  }));
}

async function loadTaskMetadata(
  supabase: ServerSupabaseClient,
  projectIds: string[],
  taskRows: TaskRow[],
): Promise<TaskMetadata> {
  let columnsQuery = supabase
    .from("project_columns")
    .select("id, project_id, name, workflow_status, position, is_default")
    .order("position", { ascending: true })
    .order("id", { ascending: true });
  columnsQuery =
    projectIds.length > 0
      ? columnsQuery.in("project_id", projectIds)
      : columnsQuery.limit(0);

  const taskIds = taskRows.map((task) => task.id);
  let membersQuery = supabase.from("project_task_members").select("*");
  membersQuery =
    taskIds.length > 0
      ? membersQuery.in("task_id", taskIds)
      : membersQuery.limit(0);
  let timeEntriesQuery = supabase
    .from("project_task_time_entries")
    .select("*");
  timeEntriesQuery =
    taskIds.length > 0
      ? timeEntriesQuery.in("task_id", taskIds)
      : timeEntriesQuery.limit(0);

  const [columnsResult, membersResult, timeEntriesResult] = await Promise.all([
    columnsQuery,
    membersQuery,
    timeEntriesQuery,
  ]);
  const errors = [
    columnsResult.error,
    membersResult.error,
    timeEntriesResult.error,
  ];
  for (const error of errors) {
    if (error && !isMissingRelation(error)) {
      throw new Error(`Failed to load project workflow data: ${error.message}`);
    }
  }

  const columns = (columnsResult.data ?? []).map((column) => ({
    id: column.id,
    name: column.name,
    status: column.workflow_status,
    position: column.position,
    isDefault: column.is_default,
  }));
  const columnsById = new Map(
    columns.map((column) => [column.id, column] as const),
  );
  const membersByTaskId = new Map<string, TaskMemberRow[]>();
  for (const row of (membersResult.data ?? []) as TaskMemberRow[]) {
    const entries = membersByTaskId.get(row.task_id) ?? [];
    entries.push(row);
    membersByTaskId.set(row.task_id, entries);
  }
  const timeEntriesByTaskId = new Map<string, TaskTimeRow[]>();
  for (const row of (timeEntriesResult.data ?? []) as TaskTimeRow[]) {
    const entries = timeEntriesByTaskId.get(row.task_id) ?? [];
    entries.push(row);
    timeEntriesByTaskId.set(row.task_id, entries);
  }

  const missingTable = errors.some((error) => isMissingRelation(error));
  const projectIdsWithColumns = new Set(
    columnsResult.data?.map((column) => column.project_id) ?? [],
  );
  const allProjectsHaveColumns =
    projectIds.length === 0 ||
    projectIds.every((projectId) => projectIdsWithColumns.has(projectId));
  const workflowAvailable = !missingTable && allProjectsHaveColumns;

  return {
    workflowAvailable,
    columns: workflowAvailable ? columns : defaultProjectColumns(),
    columnsById,
    membersByTaskId,
    timeEntriesByTaskId,
  };
}

type TaskCommentPreviewRpcRow =
  Database["public"]["Functions"]["get_project_task_card_activity"]["Returns"][number];

type TaskCommentPreviewGroup = {
  commentCount: number;
  comments: ProjectTaskCommentPreview[];
  hasUnreadActivity: boolean;
};

type TaskCommentPreviewData = {
  available: boolean;
  unreadActivityAvailable: boolean;
  byTaskId: Map<string, TaskCommentPreviewGroup>;
};

function chunkValues<T>(values: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

function groupCommentPreviewRows(
  rows: TaskCommentPreviewRpcRow[],
  directory: OrgDirectory,
): Map<string, TaskCommentPreviewGroup> {
  const grouped = new Map<string, TaskCommentPreviewGroup>();

  for (const row of rows) {
    const group = grouped.get(row.task_id) ?? {
      commentCount: Number(row.comment_count),
      comments: [],
      hasUnreadActivity: row.has_unread_activity,
    };
    group.commentCount = Number(row.comment_count);
    group.hasUnreadActivity = row.has_unread_activity;
    if (row.comment_id && row.body && row.created_at) {
      group.comments.push({
        id: row.comment_id,
        body: row.body,
        authorName: row.author_id
          ? (directory.byId.get(row.author_id)?.fullName ?? "کاربر")
          : "کاربر",
        createdAt: row.created_at,
      });
    }
    grouped.set(row.task_id, group);
  }

  return grouped;
}

async function loadTaskCommentPreviews(
  supabase: ServerSupabaseClient,
  taskIds: string[],
  directory: OrgDirectory,
): Promise<TaskCommentPreviewData> {
  if (taskIds.length === 0) {
    return {
      available: true,
      unreadActivityAvailable: true,
      byTaskId: new Map(),
    };
  }

  const rpcResults = await Promise.all(
    chunkValues(taskIds, 100).map((ids) =>
      supabase.rpc("get_project_task_card_activity", {
        p_task_ids: ids,
      }),
    ),
  );
  const rpcError = rpcResults.find((result) => result.error)?.error;

  if (!rpcError) {
    const rows = rpcResults.flatMap((result) => result.data ?? []);
    return {
      available: true,
      unreadActivityAvailable: true,
      byTaskId: groupCommentPreviewRows(rows, directory),
    };
  }
  if (!isMissingRelation(rpcError)) {
    throw new Error(
      `Failed to load task comment previews: ${rpcError.message}`,
    );
  }

  const grouped = new Map<string, TaskCommentPreviewGroup>();
  const pageSize = 500;
  for (const ids of chunkValues(taskIds, 100)) {
    let offset = 0;
    while (true) {
      const { data, error } = await supabase
        .from("project_task_comments")
        .select("id, task_id, author_id, body, created_at")
        .in("task_id", ids)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + pageSize - 1);

      if (isMissingRelation(error)) {
        return {
          available: false,
          unreadActivityAvailable: false,
          byTaskId: new Map(),
        };
      }
      if (error) {
        throw new Error(
          `Failed to load task comment previews: ${error.message}`,
        );
      }

      for (const row of data ?? []) {
        const group = grouped.get(row.task_id) ?? {
          commentCount: 0,
          comments: [],
          hasUnreadActivity: false,
        };
        group.commentCount += 1;
        if (group.comments.length < 3) {
          group.comments.push({
            id: row.id,
            body: row.body,
            authorName: row.author_id
              ? (directory.byId.get(row.author_id)?.fullName ?? "کاربر")
              : "کاربر",
            createdAt: row.created_at,
          });
        }
        grouped.set(row.task_id, group);
      }

      if ((data ?? []).length < pageSize) break;
      offset += pageSize;
    }
  }

  return {
    available: true,
    unreadActivityAvailable: false,
    byTaskId: grouped,
  };
}

function toTaskItem(
  row: TaskRow,
  project: { name: string; color: string } | undefined,
  directory: OrgDirectory,
  metadata: TaskMetadata,
  viewerId: string,
): ProjectTaskItem {
  const columnId = row.column_id || row.status;
  const assignmentRows = metadata.membersByTaskId.get(row.id) ?? [];
  const userIds = new Set(
    assignmentRows
      .map((assignment) => assignment.user_id)
      .filter((userId): userId is string => Boolean(userId)),
  );
  if (row.assignee_id) userIds.add(row.assignee_id);
  const teamIds = new Set(
    assignmentRows
      .map((assignment) => assignment.department_id)
      .filter((departmentId): departmentId is string => Boolean(departmentId)),
  );
  const assignees: ProjectTaskAssignee[] = [
    ...[...userIds].map((id) => ({
      kind: "user" as const,
      id,
      name: directory.byId.get(id)?.fullName ?? "کاربر",
    })),
    ...[...teamIds].map((id) => ({
      kind: "team" as const,
      id,
      name: directory.departmentNameById.get(id) ?? "تیم",
    })),
  ];
  const timeEntries = metadata.timeEntriesByTaskId.get(row.id) ?? [];
  const activeTimerStartedAt =
    timeEntries.find(
      (entry) => entry.user_id === viewerId && entry.stopped_at === null,
    )?.started_at ?? null;
  const primaryAssigneeId = row.assignee_id ?? [...userIds][0] ?? null;

  return {
    id: row.id,
    projectId: row.project_id,
    projectName: project?.name ?? null,
    projectColor: project?.color ?? null,
    columnId,
    columnName:
      metadata.columnsById.get(columnId)?.name ??
      PROJECT_TASK_STATUS_LABELS[toProjectTaskStatus(row.status)],
    title: row.title,
    description: row.description,
    status: toProjectTaskStatus(row.status),
    priority: toProjectPriority(row.priority),
    assigneeId: primaryAssigneeId,
    assigneeName: primaryAssigneeId
      ? (directory.byId.get(primaryAssigneeId)?.fullName ?? "کاربر")
      : (assignees[0]?.name ?? null),
    assignedUserIds: [...userIds],
    assignedTeamIds: [...teamIds],
    assignees,
    dueDate: row.due_date,
    dueTime: row.due_time ?? null,
    completedAt: row.completed_at,
    trackedSeconds: timeEntries.reduce(
      (total, entry) => total + Number(entry.elapsed_seconds),
      0,
    ),
    activeTimerStartedAt,
    createdAt: row.created_at,
    createdById: row.created_by,
    createdByName: row.created_by
      ? (directory.byId.get(row.created_by)?.fullName ?? null)
      : null,
    commentCount: 0,
    recentComments: [],
    hasUnreadActivity: false,
  };
}

function sortTasks(tasks: ProjectTaskItem[]): ProjectTaskItem[] {
  return [...tasks].sort((a, b) => {
    if (a.status !== b.status) {
      return STATUS_RANK[a.status] - STATUS_RANK[b.status];
    }
    if (a.dueDate !== b.dueDate) {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate < b.dueDate ? -1 : 1;
    }
    if (a.priority !== b.priority) {
      return PROJECT_PRIORITY_RANK[a.priority] - PROJECT_PRIORITY_RANK[b.priority];
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

async function loadProjectTaskMentionNotifications(
  supabase: ServerSupabaseClient,
  directory: OrgDirectory,
): Promise<{
  available: boolean;
  notifications: ProjectTaskMentionNotification[];
}> {
  const mentionsResult = await supabase
    .from("project_task_comment_mentions")
    .select(
      "id, task_id, project_id, comment_id, author_id, created_at, read_at",
    )
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(20);

  if (isMissingRelation(mentionsResult.error)) {
    return { available: false, notifications: [] };
  }
  if (mentionsResult.error) {
    throw new Error(
      `Failed to load project task mentions: ${mentionsResult.error.message}`,
    );
  }

  const mentionRows = (mentionsResult.data ?? []) as TaskCommentMentionRow[];
  if (mentionRows.length === 0) {
    return { available: true, notifications: [] };
  }

  const commentIds = [...new Set(mentionRows.map((row) => row.comment_id))];
  const taskIds = [...new Set(mentionRows.map((row) => row.task_id))];
  const [commentsResult, tasksResult] = await Promise.all([
    supabase
      .from("project_task_comments")
      .select("id, body, author_id")
      .in("id", commentIds),
    supabase
      .from("project_tasks")
      .select("id, project_id, title")
      .in("id", taskIds),
  ]);

  if (
    isMissingRelation(commentsResult.error) ||
    isMissingRelation(tasksResult.error)
  ) {
    return { available: false, notifications: [] };
  }
  if (commentsResult.error || tasksResult.error) {
    throw new Error(
      `Failed to load project task mention details: ${
        commentsResult.error?.message ?? tasksResult.error?.message
      }`,
    );
  }

  const taskRows = tasksResult.data ?? [];
  const projectIds = [...new Set(taskRows.map((row) => row.project_id))];
  const projectsResult =
    projectIds.length > 0
      ? await supabase
          .from("projects")
          .select("id, name")
          .in("id", projectIds)
      : { data: [], error: null };
  if (projectsResult.error) {
    throw new Error(
      `Failed to load projects for mentions: ${projectsResult.error.message}`,
    );
  }

  const commentsById = new Map(
    (commentsResult.data ?? []).map((row) => [row.id, row]),
  );
  const tasksById = new Map(taskRows.map((row) => [row.id, row]));
  const projectsById = new Map(
    (projectsResult.data ?? []).map((row) => [row.id, row]),
  );

  return {
    available: true,
    notifications: mentionRows.flatMap((mention) => {
      const comment = commentsById.get(mention.comment_id);
      const task = tasksById.get(mention.task_id);
      const project = projectsById.get(mention.project_id);
      if (!comment || !task || !project) return [];

      return [
        {
          id: mention.id,
          taskId: task.id,
          projectId: task.project_id,
          taskTitle: task.title,
          projectName: project.name,
          commentBody:
            comment.body.length > 220
              ? `${comment.body.slice(0, 220)}…`
              : comment.body,
          authorName: comment.author_id
            ? directory.byId.get(comment.author_id)?.fullName ?? "کاربر"
            : "کاربر",
          createdAt: mention.created_at,
        },
      ];
    }),
  };
}

function matchesQuery(
  query: string,
  values: (string | null | undefined)[],
): boolean {
  if (!query) return true;
  const needle = query.toLocaleLowerCase("fa");
  return values
    .filter((value): value is string => Boolean(value))
    .some((value) => value.toLocaleLowerCase("fa").includes(needle));
}

export async function getProjectsDashboard(
  filters: ProjectsFilters,
): Promise<ProjectsDashboardData> {
  const access = await requireProjectsAccess();
  const supabase = await createClient();
  const directory = await loadOrgDirectory();

  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, name, description, color, icon, status, created_by, archived_at, created_at, updated_at",
    )
    .order("status", { ascending: true })
    .order("updated_at", { ascending: false })
    .limit(120);

  if (isMissingRelation(error)) {
    return {
      available: false,
      filters,
      projects: [],
      timerAvailable: false,
      timerProjects: [],
      activeTimer: null,
      stats: { active: 0, archived: 0, owned: 0, openTasks: 0 },
    };
  }
  if (error) {
    throw new Error(`Failed to load projects: ${error.message}`);
  }

  const allProjects = (data ?? []) as ProjectRow[];
  const timerState = await loadActiveProjectTimer(supabase, access.userId);

  let memberProjectIds: Set<string> | null = null;
  if (filters.scope === "member") {
    const { data: directMemberships, error: directError } = await supabase
      .from("project_members")
      .select("project_id")
      .eq("user_id", access.userId);

    if (directError && !isMissingRelation(directError)) {
      throw new Error(
        `Failed to load project memberships: ${directError.message}`,
      );
    }

    const teamMemberships: { project_id: string }[] = [];
    if (access.teamDepartmentIds.length > 0) {
      const { data: teamRows, error: teamError } = await supabase
        .from("project_members")
        .select("project_id")
        .in("department_id", access.teamDepartmentIds);

      if (teamError && !isMissingRelation(teamError)) {
        throw new Error(
          `Failed to load team project memberships: ${teamError.message}`,
        );
      }
      teamMemberships.push(...(teamRows ?? []));
    }

    memberProjectIds = new Set(
      [...(directMemberships ?? []), ...teamMemberships].map(
        (row) => row.project_id,
      ),
    );
  }

  const filtered = allProjects.filter((project) => {
    if (filters.status !== "all" && project.status !== filters.status) {
      return false;
    }
    if (filters.scope === "owner" && project.created_by !== access.userId) {
      return false;
    }
    if (
      filters.scope === "member" &&
      memberProjectIds &&
      !memberProjectIds.has(project.id)
    ) {
      return false;
    }
    return matchesQuery(filters.q, [project.name, project.description]);
  });

  const projectIds = filtered.map((project) => project.id);
  const memberRows: MemberRow[] = [];
  const taskCounts = new Map<string, { total: number; done: number }>();

  if (projectIds.length > 0) {
    const [membersResult, taskResult] = await Promise.all([
      supabase
        .from("project_members")
        .select("id, project_id, user_id, department_id")
        .in("project_id", projectIds),
      supabase
        .from("project_tasks")
        .select("project_id, status")
        .in("project_id", projectIds),
    ]);

    if (membersResult.error && !isMissingRelation(membersResult.error)) {
      throw new Error(
        `Failed to load project members: ${membersResult.error.message}`,
      );
    }
    if (taskResult.error && !isMissingRelation(taskResult.error)) {
      throw new Error(
        `Failed to load project tasks: ${taskResult.error.message}`,
      );
    }

    memberRows.push(...((membersResult.data ?? []) as MemberRow[]));

    for (const task of taskResult.data ?? []) {
      const entry = taskCounts.get(task.project_id) ?? { total: 0, done: 0 };
      entry.total += 1;
      if (task.status === "done") entry.done += 1;
      taskCounts.set(task.project_id, entry);
    }
  }

  const { count: openTasks } = await supabase
    .from("project_tasks")
    .select("id", { count: "exact", head: true })
    .eq("assignee_id", access.userId)
    .neq("status", "done");

  return {
    available: true,
    filters,
    projects: filtered.map((project) =>
      toProjectSummary(project, memberRows, directory, taskCounts),
    ),
    timerAvailable: timerState.available,
    timerProjects: allProjects
      .filter((project) => project.status === "active")
      .map((project) => ({ id: project.id, name: project.name })),
    activeTimer: timerState.activeTimer,
    stats: {
      active: allProjects.filter((project) => project.status === "active")
        .length,
      archived: allProjects.filter((project) => project.status === "archived")
        .length,
      owned: allProjects.filter(
        (project) => project.created_by === access.userId,
      ).length,
      openTasks: openTasks ?? 0,
    },
  };
}

export async function getProjectTimerPickerData(
  projectId: string,
): Promise<ProjectTimerPickerData | null> {
  if (!UUID.test(projectId)) return null;
  await requireProjectsAccess();

  const supabase = await createClient();
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name")
    .eq("id", projectId)
    .maybeSingle();

  if (isMissingRelation(projectError)) return null;
  if (projectError) {
    throw new Error(`Failed to load timer project: ${projectError.message}`);
  }
  if (!project) return null;

  const [tasksResult, summaryResult] = await Promise.all([
    supabase
      .from("project_tasks")
      .select("id, title", { count: "exact" })
      .eq("project_id", projectId)
      .neq("status", "done")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.rpc("get_project_task_time_summary", {
      p_project_id: projectId,
    }),
  ]);

  if (tasksResult.error) {
    throw new Error(`Failed to load timer tasks: ${tasksResult.error.message}`);
  }

  let summary: ProjectTimerPickerData["summary"] = null;
  if (!isMissingRelation(summaryResult.error)) {
    if (summaryResult.error) {
      throw new Error(
        `Failed to load project time summary: ${summaryResult.error.message}`,
      );
    }

    const row = summaryResult.data?.[0];
    if (!row) {
      throw new Error("Project time summary returned no aggregate row.");
    }

    summary = {
      totalSeconds: Number(row.total_seconds),
      activeTimerCount: Number(row.active_timer_count),
      calculatedAt: row.calculated_at,
    };
  }

  return {
    project,
    tasks: tasksResult.data ?? [],
    taskCount: tasksResult.count ?? tasksResult.data?.length ?? 0,
    summary,
  };
}

export async function getProjectFormOptions(): Promise<ProjectFormOptions> {
  await requireProjectsAccess();
  const directory = await loadOrgDirectory();
  return { people: directory.people, teams: directory.teams };
}

export async function getProjectDetail(
  id: string,
): Promise<ProjectDetail | null> {
  if (!UUID.test(id)) return null;
  const access = await requireProjectsAccess();
  const supabase = await createClient();
  const directory = await loadOrgDirectory();

  const { data, error } = await supabase
    .from("projects")
    .select(
      "id, name, description, color, icon, status, created_by, archived_at, created_at, updated_at",
    )
    .eq("id", id)
    .maybeSingle();

  if (isMissingRelation(error)) return null;
  if (error) {
    throw new Error(`Failed to load project: ${error.message}`);
  }
  if (!data) return null;

  const project = data as ProjectRow;

  const [membersResult, tasksResult] = await Promise.all([
    supabase
      .from("project_members")
      .select("id, project_id, user_id, department_id")
      .eq("project_id", project.id),
    supabase
      .from("project_tasks")
      .select("*")
      .eq("project_id", project.id)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(300),
  ]);

  if (membersResult.error && !isMissingRelation(membersResult.error)) {
    throw new Error(
      `Failed to load project members: ${membersResult.error.message}`,
    );
  }
  if (tasksResult.error && !isMissingRelation(tasksResult.error)) {
    throw new Error(
      `Failed to load project tasks: ${tasksResult.error.message}`,
    );
  }

  const memberRows = (membersResult.data ?? []) as MemberRow[];
  const taskRows = (tasksResult.data ?? []) as TaskRow[];
  const taskMetadata = await loadTaskMetadata(
    supabase,
    [project.id],
    taskRows,
  );
  const commentPreviews = await loadTaskCommentPreviews(
    supabase,
    taskRows.map((task) => task.id),
    directory,
  );

  const people: ProjectMemberEntry[] = [];
  const teams: ProjectMemberEntry[] = [];
  const assignable = new Map<string, ProjectPersonPreview>();

  if (project.created_by) {
    assignable.set(project.created_by, {
      id: project.created_by,
      fullName: directory.byId.get(project.created_by)?.fullName ?? "کاربر",
    });
  }

  for (const row of memberRows) {
    if (row.user_id) {
      const person = directory.byId.get(row.user_id);
      people.push({
        membershipId: row.id,
        kind: "user",
        id: row.user_id,
        name: person?.fullName ?? "کاربر حذف‌شده",
        department: person?.department ?? null,
        memberCount: 1,
      });
      assignable.set(row.user_id, {
        id: row.user_id,
        fullName: person?.fullName ?? "کاربر",
      });
    }

    if (row.department_id) {
      const name =
        directory.departmentNameById.get(row.department_id) ?? "تیم حذف‌شده";
      teams.push({
        membershipId: row.id,
        kind: "team",
        id: row.department_id,
        name,
        department: null,
        memberCount:
          directory.memberCountByDepartment.get(row.department_id) ?? 0,
      });

      for (const [userId, membership] of directory.membersByUser) {
        if (
          membership.departmentId === row.department_id &&
          !assignable.has(userId)
        ) {
          assignable.set(userId, {
            id: userId,
            fullName: directory.byId.get(userId)?.fullName ?? "کاربر",
          });
        }
      }
    }
  }

  people.sort((a, b) => a.name.localeCompare(b.name, "fa"));
  teams.sort((a, b) => a.name.localeCompare(b.name, "fa"));

  const counts = new Map<string, { total: number; done: number }>();
  const taskItems = taskRows.map((task) => {
    const item = toTaskItem(
      task,
      { name: project.name, color: project.color },
      directory,
      taskMetadata,
      access.userId,
    );
    const comments = commentPreviews.byTaskId.get(task.id);
    return {
      ...item,
      commentCount: comments?.commentCount ?? 0,
      recentComments: comments?.comments ?? [],
      hasUnreadActivity: comments?.hasUnreadActivity ?? false,
    };
  });
  counts.set(project.id, {
    total: taskItems.length,
    done: taskItems.filter((task) => task.status === "done").length,
  });

  const summary = toProjectSummary(project, memberRows, directory, counts);

  return {
    project: summary,
    workflowAvailable: taskMetadata.workflowAvailable,
    commentPreviewsAvailable: commentPreviews.available,
    unreadActivityAvailable: commentPreviews.unreadActivityAvailable,
    columns: taskMetadata.columns,
    people,
    teams,
    assignablePeople: [...assignable.values()].sort((a, b) =>
      a.fullName.localeCompare(b.fullName, "fa"),
    ),
    assignableTeams: teams.map((team) => ({
      id: team.id,
      name: team.name,
      memberCount: team.memberCount,
    })),
    tasks: sortTasks(taskItems),
    formOptions: { people: directory.people, teams: directory.teams },
    canManage:
      project.created_by === access.userId ||
      access.scopes["projects.manage"] === "all",
    viewerId: access.userId,
    todayIso: getTodayIsoDate(),
  };
}

export async function getProjectTaskCollaboration(
  projectId: string,
  taskId: string,
): Promise<ProjectTaskCollaborationData | null> {
  if (!UUID.test(projectId) || !UUID.test(taskId)) return null;

  const access = await requireProjectsAccess();
  const supabase = await createClient();
  const directory = await loadOrgDirectory();
  const { data: taskData, error: taskError } = await supabase
    .from("project_tasks")
    .select(
      "id, project_id, title, description, status, priority, due_date, created_at, created_by",
    )
    .eq("id", taskId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (isMissingRelation(taskError)) return null;
  if (taskError) {
    throw new Error(
      `Failed to load project task for collaboration: ${taskError.message}`,
    );
  }
  if (!taskData) return null;

  const [
    projectResult,
    membersResult,
    workflowTaskResult,
    columnsResult,
    commentsResult,
    attachmentsResult,
    eventsResult,
  ] = await Promise.all([
      supabase
        .from("projects")
        .select("id, name, color, created_by")
        .eq("id", taskData.project_id)
        .maybeSingle(),
      supabase
        .from("project_members")
        .select("user_id, department_id")
        .eq("project_id", taskData.project_id),
      supabase
        .from("project_tasks")
        .select("column_id, due_time")
        .eq("id", taskData.id)
        .maybeSingle(),
      supabase
        .from("project_columns")
        .select("id, name, workflow_status")
        .eq("project_id", taskData.project_id),
      supabase
        .from("project_task_comments")
        .select(
          "id, body, author_id, mentioned_user_ids, created_at",
        )
        .eq("task_id", taskData.id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("project_task_attachments")
        .select(
          "id, storage_path, file_name, mime_type, size_bytes, uploaded_by, created_at",
        )
        .eq("task_id", taskData.id)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("project_task_events")
        .select(
          "id, actor_id, event_type, from_status, to_status, from_column_id, to_column_id, occurred_at",
        )
        .eq("task_id", taskData.id)
        .order("occurred_at", { ascending: false })
        .limit(100),
  ]);

  if (isMissingRelation(projectResult.error)) return null;
  if (projectResult.error) {
    throw new Error(
      `Failed to load project for collaboration: ${projectResult.error.message}`,
    );
  }
  if (!projectResult.data) return null;
  if (membersResult.error) {
    throw new Error(
      `Failed to load project members for collaboration: ${membersResult.error.message}`,
    );
  }
  if (
    (workflowTaskResult.error &&
      !isMissingRelation(workflowTaskResult.error)) ||
    (columnsResult.error && !isMissingRelation(columnsResult.error)) ||
    (commentsResult.error && !isMissingRelation(commentsResult.error)) ||
    (attachmentsResult.error && !isMissingRelation(attachmentsResult.error)) ||
    (eventsResult.error && !isMissingRelation(eventsResult.error))
  ) {
    const error =
      workflowTaskResult.error ??
      columnsResult.error ??
      commentsResult.error ??
      attachmentsResult.error ??
      eventsResult.error;
    throw new Error(`Failed to load task collaboration: ${error?.message}`);
  }

  const project = projectResult.data;
  const memberRows = membersResult.data ?? [];
  const columnRows = isMissingRelation(columnsResult.error)
    ? []
    : ((columnsResult.data ?? []) as ProjectColumnRow[]);
  const columnsById = new Map(
    columnRows.map((column) => [column.id, column.name]),
  );
  const taskStatus = toProjectTaskStatus(taskData.status);
  const currentColumnId =
    workflowTaskResult.data?.column_id || taskData.status;
  const canManage =
    project.created_by === access.userId ||
    access.scopes["projects.manage"] === "all";

  const mentionableIds = new Set<string>();
  if (project.created_by) mentionableIds.add(project.created_by);
  for (const member of memberRows) {
    if (member.user_id) mentionableIds.add(member.user_id);
    if (member.department_id) {
      for (const [userId, membership] of directory.membersByUser) {
        if (membership.departmentId === member.department_id) {
          mentionableIds.add(userId);
        }
      }
    }
  }
  const mentionablePeople = [...mentionableIds]
    .filter((userId) => userId !== access.userId && directory.byId.has(userId))
    .map((id) => ({
      id,
      fullName: directory.byId.get(id)?.fullName ?? "کاربر",
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "fa"));

  const collaborationAvailable =
    !isMissingRelation(commentsResult.error) &&
    !isMissingRelation(attachmentsResult.error);
  const commentRows = collaborationAvailable
    ? ((commentsResult.data ?? []) as TaskCommentRow[])
    : [];
  const attachmentRows = collaborationAvailable
    ? ((attachmentsResult.data ?? []) as TaskAttachmentRow[])
    : [];
  const eventRows = isMissingRelation(eventsResult.error)
    ? []
    : ((eventsResult.data ?? []) as TaskEventRow[]);

  const signedUrlByPath = new Map<string, string | null>();
  if (attachmentRows.length > 0) {
    try {
      const admin = createAdminClient();
      const { data, error } = await admin.storage
        .from("project-task-attachments")
        .createSignedUrls(
          attachmentRows.map((attachment) => attachment.storage_path),
          60 * 60,
        );

      if (error) {
        console.error("getProjectTaskCollaboration signed URLs failed", error);
        for (const attachment of attachmentRows) {
          signedUrlByPath.set(attachment.storage_path, null);
        }
      } else {
        for (const item of data ?? []) {
          if (item.path) {
            signedUrlByPath.set(
              item.path,
              item.error ? null : item.signedUrl,
            );
          }
        }
      }
    } catch (error) {
      console.error("getProjectTaskCollaboration signed URLs failed", error);
      for (const attachment of attachmentRows) {
        signedUrlByPath.set(attachment.storage_path, null);
      }
    }
  }

  const comments: ProjectTaskComment[] = commentRows.map((comment) => ({
    id: comment.id,
    body: comment.body,
    authorName: comment.author_id
      ? directory.byId.get(comment.author_id)?.fullName ?? "کاربر"
      : "کاربر",
    createdAt: comment.created_at,
    mentionedPeople: comment.mentioned_user_ids
      .filter((id) => directory.byId.has(id))
      .map((id) => ({
        id,
        fullName: directory.byId.get(id)?.fullName ?? "کاربر",
      })),
  }));
  const attachments: ProjectTaskAttachment[] = attachmentRows.map(
    (attachment) => ({
      id: attachment.id,
      fileName: attachment.file_name,
      mimeType: attachment.mime_type,
      sizeBytes: attachment.size_bytes,
      uploadedById: attachment.uploaded_by,
      uploadedByName: attachment.uploaded_by
        ? directory.byId.get(attachment.uploaded_by)?.fullName ?? "کاربر"
        : "کاربر",
      createdAt: attachment.created_at,
      downloadUrl: signedUrlByPath.get(attachment.storage_path) ?? null,
      canDelete:
        attachment.uploaded_by === access.userId || canManage,
    }),
  );
  const activity: ProjectTaskActivityItem[] = eventRows.map((event) => ({
    id: event.id,
    eventType: event.event_type,
    actorName: event.actor_id
      ? directory.byId.get(event.actor_id)?.fullName ?? "کاربر"
      : "کاربر",
    occurredAt: event.occurred_at,
    fromColumnName: event.from_column_id
      ? columnsById.get(event.from_column_id) ?? null
      : null,
    toColumnName: event.to_column_id
      ? columnsById.get(event.to_column_id) ?? null
      : null,
    fromStatus: event.from_status
      ? toProjectTaskStatus(event.from_status)
      : null,
    toStatus: event.to_status ? toProjectTaskStatus(event.to_status) : null,
  }));
  const taskCardActivity = await loadTaskCommentPreviews(
    supabase,
    [taskData.id],
    directory,
  );
  const taskActivity = taskCardActivity.byTaskId.get(taskData.id);

  return {
    collaborationAvailable,
    activityAvailable: !isMissingRelation(eventsResult.error),
    activityReadAvailable: taskCardActivity.unreadActivityAvailable,
    project: {
      id: project.id,
      name: project.name,
      color: project.color,
    },
    task: {
      id: taskData.id,
      title: taskData.title,
      description: taskData.description,
      status: taskStatus,
      priority: toProjectPriority(taskData.priority),
      dueDate: taskData.due_date,
      dueTime: workflowTaskResult.data?.due_time ?? null,
      columnName:
        columnsById.get(currentColumnId) ??
        PROJECT_TASK_STATUS_LABELS[taskStatus],
      createdAt: taskData.created_at,
      createdByName: taskData.created_by
        ? directory.byId.get(taskData.created_by)?.fullName ?? "کاربر"
        : "کاربر",
      hasUnreadActivity: taskActivity?.hasUnreadActivity ?? false,
    },
    comments,
    attachments,
    activity,
    mentionablePeople,
    canManage,
    viewerId: access.userId,
    todayIso: getTodayIsoDate(),
  };
}

type ActivityTimeEntryRow = Pick<
  TaskTimeRow,
  | "id"
  | "project_id"
  | "task_id"
  | "user_id"
  | "started_at"
  | "stopped_at"
  | "elapsed_seconds"
>;
type ActivityTaskRow = Pick<
  TaskRow,
  "id" | "project_id" | "title" | "description"
>;
type ActivityProjectRow = Pick<ProjectRow, "id" | "name" | "description">;
type ActivityColumnRow = Pick<ProjectColumnRow, "id" | "name">;
type ActivityQueryResult<T> = {
  data: T[] | null;
  error: { message: string; code?: string } | null;
};

function asJsonObject(value: Json | undefined): Record<string, Json | undefined> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value
    : {};
}

function asJsonString(value: Json | undefined): string | null {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return null;
}

const ACTIVITY_FIELD_LABELS: Record<string, string> = {
  name: "نام",
  title: "عنوان",
  description: "توضیح",
  status: "وضعیت",
  priority: "اولویت",
  assignee_id: "مسئول",
  department_id: "تیم",
  due_date: "تاریخ مهلت",
  due_time: "ساعت مهلت",
  color: "رنگ",
  icon: "نماد",
  archived_at: "زمان بایگانی",
};

const ACTIVITY_EVENT_LABELS: Record<string, string> = {
  task_created: "کار را ایجاد کرد",
  task_deleted: "کار را حذف کرد",
  task_moved: "وضعیت یا ستون کار را تغییر داد",
  task_updated: "جزئیات کار را ویرایش کرد",
  priority_changed: "اولویت کار را تغییر داد",
  assignee_changed: "مسئول کار را تغییر داد",
  assignee_added: "همکار را به کار افزود",
  assignee_removed: "همکار را از کار برداشت",
  deadline_changed: "مهلت کار را تغییر داد",
  comment_added: "نظر ثبت کرد",
  attachment_added: "پیوست افزود",
  attachment_removed: "پیوست را حذف کرد",
  timer_started: "زمان‌سنج کار را شروع کرد",
  timer_stopped: "زمان‌سنج کار را متوقف کرد",
  project_created: "پروژه را ایجاد کرد",
  project_updated: "اطلاعات پروژه را ویرایش کرد",
};

function formatActivityTimestamp(value: string): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

function formatActivityValue(
  key: string,
  value: Json | undefined,
  eventType: string,
  directory: OrgDirectory,
): string {
  if (value === undefined || value === null) {
    if (key === "assignee_id") return "بدون مسئول";
    if (key === "department_id") return "بدون تیم";
    return "—";
  }

  if (key === "priority") {
    return PROJECT_PRIORITY_LABELS[toProjectPriority(value)];
  }
  if (key === "status") {
    if (eventType.startsWith("project_")) {
      return value === "archived" ? "بایگانی‌شده" : "فعال";
    }
    return PROJECT_TASK_STATUS_LABELS[toProjectTaskStatus(value)];
  }
  if (key === "assignee_id" || key === "user_id") {
    const userId = asJsonString(value);
    return userId
      ? (directory.byId.get(userId)?.fullName ?? "کاربر")
      : "بدون مسئول";
  }
  if (key === "department_id") {
    const departmentId = asJsonString(value);
    return departmentId
      ? (directory.departmentNameById.get(departmentId) ?? "تیم")
      : "بدون تیم";
  }
  if (key === "due_date" && typeof value === "string") {
    const date = new Date(`${value}T12:00:00+03:30`);
    return Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat("fa-IR", {
          dateStyle: "medium",
          timeZone: "Asia/Tehran",
        }).format(date);
  }
  if (key === "archived_at" && typeof value === "string") {
    return formatActivityTimestamp(value);
  }
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  if (typeof value === "number") return value.toLocaleString("fa-IR");
  if (typeof value === "string") return value || "—";
  return JSON.stringify(value);
}

function snapshotDiff(
  before: Record<string, Json | undefined>,
  after: Record<string, Json | undefined>,
  eventType: string,
  directory: OrgDirectory,
): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changes: string[] = [];

  for (const key of keys) {
    if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue;
    changes.push(
      `${ACTIVITY_FIELD_LABELS[key] ?? key}: «${formatActivityValue(
        key,
        before[key],
        eventType,
        directory,
      )}» ← «${formatActivityValue(key, after[key], eventType, directory)}»`,
    );
  }

  return changes;
}

function buildActivityDetails(
  event: TaskEventRow,
  commentById: Map<string, string>,
  columnNameById: Map<string, string>,
  directory: OrgDirectory,
): string | null {
  const payload = asJsonObject(event.payload);
  const before = asJsonObject(payload.before);
  const after = asJsonObject(payload.after);
  const description =
    asJsonString(payload.description) ?? asJsonString(after.description);

  if (
    event.event_type === "task_updated" ||
    event.event_type === "priority_changed" ||
    event.event_type === "assignee_changed" ||
    event.event_type === "deadline_changed" ||
    event.event_type === "project_updated"
  ) {
    const changes = snapshotDiff(before, after, event.event_type, directory);
    return changes.length > 0 ? changes.join("\n") : null;
  }
  if (event.event_type === "task_moved") {
    const from =
      (event.from_column_id
        ? columnNameById.get(event.from_column_id)
        : null) ??
      (event.from_status
        ? PROJECT_TASK_STATUS_LABELS[toProjectTaskStatus(event.from_status)]
        : null);
    const to =
      (event.to_column_id ? columnNameById.get(event.to_column_id) : null) ??
      (event.to_status
        ? PROJECT_TASK_STATUS_LABELS[toProjectTaskStatus(event.to_status)]
        : null);
    const movement = from && to ? `از «${from}» به «${to}»` : null;
    const changes = snapshotDiff(before, after, event.event_type, directory);
    return [movement, ...changes]
      .filter((detail): detail is string => Boolean(detail))
      .join("\n") || null;
  }
  if (event.event_type === "comment_added") {
    const commentId = asJsonString(payload.comment_id);
    return commentId ? (commentById.get(commentId) ?? null) : null;
  }
  if (
    event.event_type === "attachment_added" ||
    event.event_type === "attachment_removed"
  ) {
    const fileName = asJsonString(payload.file_name);
    return fileName ? `فایل: ${fileName}` : null;
  }
  if (event.event_type === "assignee_added" || event.event_type === "assignee_removed") {
    const userId = asJsonString(payload.user_id);
    const departmentId = asJsonString(payload.department_id);
    if (userId) {
      return `همکار: ${directory.byId.get(userId)?.fullName ?? "کاربر"}`;
    }
    if (departmentId) {
      return `تیم: ${directory.departmentNameById.get(departmentId) ?? "تیم"}`;
    }
    return null;
  }
  if (event.event_type === "timer_stopped") {
    const seconds = Number(payload.elapsed_seconds ?? 0);
    return seconds > 0 ? `مدت ثبت‌شده: ${formatDuration(seconds)}` : null;
  }
  if (
    event.event_type === "task_created" ||
    event.event_type === "task_deleted" ||
    event.event_type === "project_created"
  ) {
    return description ? `توضیح: ${description}` : null;
  }

  return null;
}

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [
    hours > 0 ? `${hours.toLocaleString("fa-IR")} ساعت` : null,
    minutes > 0 ? `${minutes.toLocaleString("fa-IR")} دقیقه` : null,
    hours === 0 && minutes === 0
      ? `${remainder.toLocaleString("fa-IR")} ثانیه`
      : null,
  ]
    .filter(Boolean)
    .join(" ");
}

async function loadProjectActivityEventRows(
  supabase: ServerSupabaseClient,
  range: { startAt: string; endAt: string },
  actorIds: string[] | null,
): Promise<{ available: boolean; rows: TaskEventRow[] }> {
  if (actorIds?.length === 0) return { available: true, rows: [] };

  const rows: TaskEventRow[] = [];
  const pageSize = 500;
  let offset = 0;
  while (true) {
    let query = supabase
      .from("project_task_events")
      .select(
        "id, organization_id, project_id, task_id, actor_id, event_type, from_status, to_status, from_column_id, to_column_id, payload, occurred_at",
      )
      .gte("occurred_at", range.startAt)
      .lt("occurred_at", range.endAt)
      .order("occurred_at", { ascending: false })
      .order("id", { ascending: false });
    if (actorIds) query = query.in("actor_id", actorIds);

    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (isMissingRelation(error)) return { available: false, rows: [] };
    if (error) {
      throw new Error(`Failed to load project activity: ${error.message}`);
    }

    const pageRows = (data ?? []) as TaskEventRow[];
    rows.push(...pageRows);
    if (pageRows.length < pageSize) break;
    offset += pageSize;
  }

  return { available: true, rows };
}

async function loadProjectActivityTimeRows(
  supabase: ServerSupabaseClient,
  range: { startAt: string; endAt: string },
  actorIds: string[] | null,
): Promise<{ available: boolean; rows: ActivityTimeEntryRow[] }> {
  if (actorIds?.length === 0) return { available: true, rows: [] };

  const rows: ActivityTimeEntryRow[] = [];
  const pageSize = 500;
  let offset = 0;
  while (true) {
    let query = supabase
      .from("project_task_time_entries")
      .select(
        "id, project_id, task_id, user_id, started_at, stopped_at, elapsed_seconds",
      )
      .lt("started_at", range.endAt)
      .or(`stopped_at.is.null,stopped_at.gt.${range.startAt}`)
      .order("started_at", { ascending: true })
      .order("id", { ascending: true });
    if (actorIds) query = query.in("user_id", actorIds);

    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (isMissingRelation(error)) return { available: false, rows: [] };
    if (error) {
      throw new Error(`Failed to load project tracked time: ${error.message}`);
    }

    const pageRows = (data ?? []) as ActivityTimeEntryRow[];
    rows.push(...pageRows);
    if (pageRows.length < pageSize) break;
    offset += pageSize;
  }

  return { available: true, rows };
}

async function loadRowsByIds<T>(
  ids: string[],
  load: (ids: string[]) => PromiseLike<ActivityQueryResult<T>>,
  label: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (const idChunk of chunkValues(ids, 100)) {
    const { data, error } = await load(idChunk);
    if (error) {
      throw new Error(`Failed to load ${label}: ${error.message}`);
    }
    rows.push(...(data ?? []));
  }
  return rows;
}

type HrTaskStateRow = Pick<
  TaskRow,
  | "id"
  | "project_id"
  | "title"
  | "column_id"
  | "status"
  | "due_date"
  | "due_time"
  | "assignee_id"
  | "created_at"
  | "completed_at"
>;
type HrStatusEventRow = {
  task_id: string | null;
  to_status: string | null;
  to_column_id: string | null;
};
type HrTaskMemberRow = Pick<
  TaskMemberRow,
  "task_id" | "user_id" | "department_id"
>;

const HR_OVERDUE_LIMIT = 300;

/**
 * Loads the structured daily data: the state each tracked/completed task had at
 * the end of the report day (reconstructed from its events) and the deadlines
 * that were already missed. Returns null when the workflow tables are missing so
 * the page keeps its simple fallback.
 */
async function loadHrDailyReport({
  supabase,
  range,
  isoDate,
  timeEntries,
  completedByUser,
  visiblePeople,
  selectedMemberId,
}: {
  supabase: ServerSupabaseClient;
  range: { endAt: string };
  isoDate: string;
  timeEntries: ProjectActivityTimeEntry[];
  completedByUser: Map<string, Map<string, string>>;
  visiblePeople: ProjectActivityPersonRef[];
  selectedMemberId: string | null;
}): Promise<HrDailyReport | null> {
  const trackedTaskIds = [
    ...new Set(timeEntries.map((entry) => entry.taskId)),
  ];
  const completedTaskIds = [
    ...new Set(
      [...completedByUser.values()].flatMap((map) => [...map.keys()]),
    ),
  ];
  const activityTaskIds = [...new Set([...trackedTaskIds, ...completedTaskIds])];

  const [taskStateRows, overdueResult] = await Promise.all([
    loadRowsByIds<HrTaskStateRow>(
      activityTaskIds,
      (ids) =>
        supabase
          .from("project_tasks")
          .select(
            "id, project_id, title, column_id, status, due_date, due_time, assignee_id, created_at, completed_at",
          )
          .in("id", ids),
      "HR tasks",
    ),
    supabase
      .from("project_tasks")
      .select(
        "id, project_id, title, column_id, status, due_date, due_time, assignee_id, created_at, completed_at",
      )
      .lt("due_date", isoDate)
      .neq("status", "done")
      .order("due_date", { ascending: true })
      .limit(HR_OVERDUE_LIMIT),
  ]);

  if (isMissingRelation(overdueResult.error)) {
    return null;
  }
  if (overdueResult.error) {
    throw new Error(
      `Failed to load overdue tasks: ${overdueResult.error.message}`,
    );
  }

  const overdueRows = (overdueResult.data ?? []) as HrTaskStateRow[];
  const allTaskIds = [
    ...new Set([...activityTaskIds, ...overdueRows.map((row) => row.id)]),
  ];
  const taskStateById = new Map(
    [...taskStateRows, ...overdueRows].map((row) => [row.id, row] as const),
  );

  const overdueAssignments: HrTaskMemberRow[] = [];
  for (const idChunk of chunkValues(
    overdueRows.map((row) => row.id),
    100,
  )) {
    const { data, error } = await supabase
      .from("project_task_members")
      .select("task_id, user_id, department_id")
      .in("task_id", idChunk)
      .not("user_id", "is", null);
    if (isMissingRelation(error)) {
      return null;
    }
    if (error) {
      throw new Error(
        `Failed to load overdue assignments: ${error.message}`,
      );
    }
    overdueAssignments.push(...((data ?? []) as HrTaskMemberRow[]));
  }

  // End-of-day state per task: the last status/column move before the day ends.
  const endOfDayStatus = new Map<
    string,
    { status: string | null; columnId: string | null }
  >();
  for (const idChunk of chunkValues(allTaskIds, 100)) {
    const { data, error } = await supabase
      .from("project_task_events")
      .select("task_id, to_status, to_column_id")
      .in("task_id", idChunk)
      .lt("occurred_at", range.endAt)
      .not("to_status", "is", null)
      .order("occurred_at", { ascending: false });
    if (isMissingRelation(error)) {
      return null;
    }
    if (error) {
      throw new Error(`Failed to load task states: ${error.message}`);
    }
    for (const event of (data ?? []) as HrStatusEventRow[]) {
      if (!event.task_id || endOfDayStatus.has(event.task_id)) continue;
      endOfDayStatus.set(event.task_id, {
        status: event.to_status,
        columnId: event.to_column_id,
      });
    }
  }

  const columnIds = [
    ...new Set(
      [
        ...allTaskIds.flatMap((id) => {
          const state = endOfDayStatus.get(id);
          const current = taskStateById.get(id);
          return [state?.columnId ?? null, current?.column_id ?? null];
        }),
      ].filter((id): id is string => Boolean(id)),
    ),
  ];
  const columnRows = await loadRowsByIds<ActivityColumnRow>(
    columnIds,
    (ids) => supabase.from("project_columns").select("id, name").in("id", ids),
    "HR columns",
  );
  const columnNameById = new Map(
    columnRows.map((column) => [column.id, column.name]),
  );

  const projectIds = [
    ...new Set(
      allTaskIds
        .map((id) => taskStateById.get(id)?.project_id ?? null)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const projectRows = await loadRowsByIds<ActivityProjectRow>(
    projectIds,
    (ids) => supabase.from("projects").select("id, name, description").in("id", ids),
    "HR projects",
  );
  const projectNameById = new Map(
    projectRows.map((project) => [project.id, project.name]),
  );

  const taskInfo = new Map<string, HrTaskInfo>();
  for (const taskId of allTaskIds) {
    const row = taskStateById.get(taskId);
    if (!row) continue;
    const state = endOfDayStatus.get(taskId);
    const status = toProjectTaskStatus(state?.status ?? row.status);
    const columnId = state?.columnId ?? row.column_id;
    taskInfo.set(taskId, {
      title: row.title,
      projectId: row.project_id,
      projectName:
        projectNameById.get(row.project_id) ?? "پروژه حذف‌شده",
      columnName: columnNameById.get(columnId) ?? "—",
      status,
      dueDate: row.due_date,
      dueTime: row.due_time,
      createdAt: row.created_at ?? null,
      completedAt: row.completed_at ?? null,
    });
  }

  const visibleIds = new Set(visiblePeople.map((person) => person.id));
  const missedByUser = new Map<string, HrMissedDeadline[]>();
  const missedKeys = new Set<string>();

  const addMissed = (userId: string, taskId: string) => {
    if (!visibleIds.has(userId)) return;
    const key = `${userId}:${taskId}`;
    if (missedKeys.has(key)) return;

    const row = taskStateById.get(taskId);
    if (!row || !row.due_date) return;

    const info = taskInfo.get(row.id);
    // Reconstructed state wins: a task completed on the report day is not
    // "missed" for that day even if it is open again today.
    if (info?.status === "done") return;

    missedKeys.add(key);
    const list = missedByUser.get(userId) ?? [];
    list.push({
      taskId: row.id,
      title: row.title,
      projectId: row.project_id,
      projectName: info?.projectName ?? "پروژه حذف‌شده",
      dueDate: row.due_date,
      columnName: info?.columnName ?? "—",
      daysLate: daysLateFrom(row.due_date, isoDate),
    });
    missedByUser.set(userId, list);
  };

  for (const assignment of overdueAssignments) {
    if (assignment.user_id) {
      addMissed(assignment.user_id, assignment.task_id);
    }
  }
  // The legacy single-assignee column still owns direct tasks.
  for (const row of overdueRows) {
    if (row.assignee_id) {
      addMissed(row.assignee_id, row.id);
    }
  }

  return buildHrDailyReport({
    isoDate,
    timeEntries,
    completedByUser,
    taskInfo,
    missedByUser,
    visiblePeople,
    selectedMemberId,
  });
}

export async function getProjectActivityAnalytics(
  filters: ProjectActivityFilters,
): Promise<ProjectActivityAnalyticsData> {
  const access = await requireProjectsAccess();
  const supabase = await createClient();
  const directory = await loadOrgDirectory();
  const canUseTeamScope =
    access.scopes["projects.view"] === "team" ||
    access.scopes["projects.view"] === "all";
  const canUseAllScope = access.scopes["projects.view"] === "all";
  const requestedScope: ProjectActivityFilters["scope"] =
    filters.scope === "all"
      ? canUseAllScope
        ? "all"
        : canUseTeamScope
          ? "team"
          : "me"
      : filters.scope === "team" && canUseTeamScope
        ? "team"
        : "me";

  const teamDepartments = new Set(access.teamDepartmentIds);
  const teamActorIds = [
    access.userId,
    ...[...directory.membersByUser.entries()]
      .filter(([, member]) => Boolean(member.departmentId && teamDepartments.has(member.departmentId)))
      .map(([userId]) => userId),
  ];
  const scopedActorIds =
    requestedScope === "all"
      ? null
      : requestedScope === "team"
        ? [...new Set(teamActorIds)]
        : [access.userId];

  const visiblePeople = directory.people
    .filter(
      (person) => !scopedActorIds || scopedActorIds.includes(person.id),
    )
    .map((person) => ({
      id: person.id,
      fullName: person.fullName,
      department: person.department,
      role: person.role,
    }));
  const requestedMemberId =
    filters.member === "me" ? access.userId : filters.member;
  const selectedMemberId =
    requestedScope === "me"
      ? access.userId
      : requestedMemberId === null
        ? null
        : visiblePeople.some((person) => person.id === requestedMemberId)
          ? requestedMemberId
          : access.userId;
  const actorIds = selectedMemberId
    ? [selectedMemberId]
    : scopedActorIds;

  const safeFilters: ProjectActivityFilters = {
    ...filters,
    scope: requestedScope,
    member: selectedMemberId,
  };
  const range = getProjectActivityRange(safeFilters);

  const [eventResult, timeResult] = await Promise.all([
    loadProjectActivityEventRows(supabase, range, actorIds),
    loadProjectActivityTimeRows(supabase, range, actorIds),
  ]);
  if (!eventResult.available && !timeResult.available) {
    return {
      available: false,
      eventsAvailable: false,
      timersAvailable: false,
      commentDetailsAvailable: false,
      filters: safeFilters,
      range,
      canUseTeamScope,
      canUseAllScope,
      viewerId: access.userId,
      visiblePeople,
      selectedMemberId,
      events: [],
      timeEntries: [],
      hr: null,
      summary: {
        eventCount: 0,
        commentCount: 0,
        completedTaskCount: 0,
        projectCount: 0,
        trackedSeconds: 0,
      },
    };
  }

  const eventRows = eventResult.rows;
  const timeRows = timeResult.rows;
  const projectIds = [
    ...new Set(
      [...eventRows.map((row) => row.project_id), ...timeRows.map((row) => row.project_id)]
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const taskIds = [
    ...new Set(
      [
        ...eventRows.map((row) => row.task_id),
        ...timeRows.map((row) => row.task_id),
      ].filter((id): id is string => Boolean(id)),
    ),
  ];
  const columnIds = [
    ...new Set(
      eventRows.flatMap((row) =>
        [row.from_column_id, row.to_column_id].filter(
          (id): id is string => Boolean(id),
        ),
      ),
    ),
  ];
  const commentIds = [
    ...new Set(
      eventRows
        .filter((row) => row.event_type === "comment_added")
        .map((row) => asJsonString(asJsonObject(row.payload).comment_id))
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const [projectRows, taskRows, columnRows] = await Promise.all([
    loadRowsByIds<ActivityProjectRow>(
      projectIds,
      (ids) =>
        supabase
          .from("projects")
          .select("id, name, description")
          .in("id", ids),
      "activity projects",
    ),
    loadRowsByIds<ActivityTaskRow>(
      taskIds,
      (ids) =>
        supabase
          .from("project_tasks")
          .select("id, project_id, title, description")
          .in("id", ids),
      "activity tasks",
    ),
    loadRowsByIds<ActivityColumnRow>(
      columnIds,
      (ids) =>
        supabase.from("project_columns").select("id, name").in("id", ids),
      "activity columns",
    ),
  ]);

  const commentById = new Map<string, string>();
  let commentDetailsAvailable = true;
  for (const idChunk of chunkValues(commentIds, 100)) {
    const { data, error } = await supabase
      .from("project_task_comments")
      .select("id, body")
      .in("id", idChunk);
    if (isMissingRelation(error)) {
      commentDetailsAvailable = false;
      break;
    }
    if (error) {
      throw new Error(`Failed to load activity comments: ${error.message}`);
    }
    for (const comment of data ?? []) {
      commentById.set(comment.id, comment.body);
    }
  }

  const projectById = new Map(projectRows.map((project) => [project.id, project]));
  const taskById = new Map(taskRows.map((task) => [task.id, task]));
  const columnNameById = new Map(
    columnRows.map((column) => [column.id, column.name]),
  );
  const historicalTaskById = new Map<
    string,
    { title: string | null; description: string | null }
  >();

  for (const event of eventRows) {
    if (!event.task_id || historicalTaskById.has(event.task_id)) continue;
    const payload = asJsonObject(event.payload);
    const before = asJsonObject(payload.before);
    const after = asJsonObject(payload.after);
    historicalTaskById.set(event.task_id, {
      title:
        asJsonString(after.title) ??
        asJsonString(payload.title) ??
        asJsonString(before.title),
      description:
        asJsonString(after.description) ??
        asJsonString(payload.description) ??
        asJsonString(before.description),
    });
  }

  const events: ProjectActivityEvent[] = eventRows.map((event) => {
    const payload = asJsonObject(event.payload);
    const before = asJsonObject(payload.before);
    const after = asJsonObject(payload.after);
    const fallbackTask = event.task_id
      ? historicalTaskById.get(event.task_id)
      : undefined;
    const project = event.project_id
      ? projectById.get(event.project_id)
      : undefined;

    return {
      id: event.id,
      projectId: event.project_id,
      projectName:
        project?.name ??
        asJsonString(after.name) ??
        asJsonString(before.name) ??
        null,
      taskId: event.task_id,
      taskTitle:
        (event.task_id ? taskById.get(event.task_id)?.title : null) ??
        fallbackTask?.title ??
        null,
      actorId: event.actor_id,
      actorName: event.actor_id
        ? (directory.byId.get(event.actor_id)?.fullName ?? "کاربر")
        : "سامانه",
      eventType: event.event_type,
      action: ACTIVITY_EVENT_LABELS[event.event_type] ?? "تغییری ثبت کرد",
      occurredAt: event.occurred_at,
      fromColumnName: event.from_column_id
        ? (columnNameById.get(event.from_column_id) ?? null)
        : null,
      toColumnName: event.to_column_id
        ? (columnNameById.get(event.to_column_id) ?? null)
        : null,
      toStatus: event.to_status,
      details: buildActivityDetails(
        event,
        commentById,
        columnNameById,
        directory,
      ),
    };
  });

  const rangeStartMs = Date.parse(range.startAt);
  const rangeEndMs = Date.parse(range.endAt);
  const nowMs = Date.now();
  const timeEntries: ProjectActivityTimeEntry[] = timeRows.flatMap((row) => {
    const startedMs = Date.parse(row.started_at);
    const actualEndMs = row.stopped_at
      ? Date.parse(row.stopped_at)
      : nowMs;
    const clippedStart = Math.max(startedMs, rangeStartMs);
    const clippedEnd = Math.min(actualEndMs, rangeEndMs);
    const seconds = Math.max(
      0,
      Math.floor((clippedEnd - clippedStart) / 1000),
    );
    if (seconds === 0) return [];

    const task = taskById.get(row.task_id);
    const historicalTask = historicalTaskById.get(row.task_id);
    const project = row.project_id
      ? projectById.get(row.project_id)
      : undefined;

    return [
      {
        id: row.id,
        projectId: row.project_id,
        projectName: project?.name ?? null,
        taskId: row.task_id,
        taskTitle:
          task?.title ?? historicalTask?.title ?? "کار حذف‌شده",
        taskDescription:
          task?.description ?? historicalTask?.description ?? null,
        userId: row.user_id,
        actorName: row.user_id
          ? (directory.byId.get(row.user_id)?.fullName ?? "کاربر")
          : "کاربر",
        startedAt: row.started_at,
        stoppedAt: row.stopped_at,
        active: row.stopped_at === null,
        seconds,
      },
    ];
  });

  const projectIdsInReport = new Set<string>();
  for (const event of events) {
    if (event.projectId) projectIdsInReport.add(event.projectId);
  }
  for (const entry of timeEntries) {
    if (entry.projectId) projectIdsInReport.add(entry.projectId);
  }

  // Count distinct (person, task) completions so the KPI matches the per-person
  // worklog even when a task was reopened and completed again in the range.
  const completedTaskKeys = new Set(
    events
      .filter(
        (event) =>
          event.eventType === "task_moved" && event.toStatus === "done",
      )
      .map(
        (event) =>
          `${event.actorId ?? "system"}:${event.taskId ?? `event-${event.id}`}`,
      ),
  );

  let hr: HrDailyReport | null = null;
  if (safeFilters.period === "daily") {
    const completedByUser = new Map<string, Map<string, string>>();
    for (const event of events) {
      if (
        event.eventType !== "task_moved" ||
        event.toStatus !== "done" ||
        !event.actorId ||
        !event.taskId
      ) {
        continue;
      }
      const map =
        completedByUser.get(event.actorId) ?? new Map<string, string>();
      map.set(event.taskId, event.occurredAt);
      completedByUser.set(event.actorId, map);
    }

    hr = await loadHrDailyReport({
      supabase,
      range,
      isoDate: safeFilters.date,
      timeEntries,
      completedByUser,
      visiblePeople,
      selectedMemberId,
    });
  }

  return {
    available: true,
    eventsAvailable: eventResult.available,
    timersAvailable: timeResult.available,
    commentDetailsAvailable,
    filters: safeFilters,
    range,
    canUseTeamScope,
    canUseAllScope,
    viewerId: access.userId,
    visiblePeople,
    selectedMemberId,
    events,
    timeEntries,
    hr,
    summary: {
      eventCount: events.length,
      commentCount: events.filter((event) => event.eventType === "comment_added")
        .length,
      completedTaskCount: completedTaskKeys.size,
      projectCount: projectIdsInReport.size,
      trackedSeconds: timeEntries.reduce((total, entry) => total + entry.seconds, 0),
    },
  };
}

export async function getMyTasks(
  filters: MyTasksFilters,
): Promise<MyTasksData> {
  const access = await requireProjectsAccess();
  const supabase = await createClient();
  const directory = await loadOrgDirectory();
  const todayIso = getTodayIsoDate();

  const { data: projectsData, error: projectsError } = await supabase
    .from("projects")
    .select("id, name, color")
    .order("name", { ascending: true })
    .limit(300);

  if (isMissingRelation(projectsError)) {
    return {
      available: false,
      workflowAvailable: false,
      commentPreviewsAvailable: false,
      unreadActivityAvailable: false,
      filters,
      tasks: [],
      projects: [],
      stats: { open: 0, overdue: 0, today: 0, done: 0 },
      canUseTeamScope: false,
      canUseAllScope: false,
      mentionNotificationsAvailable: false,
      mentionNotifications: [],
      todayIso,
    };
  }
  if (projectsError) {
    throw new Error(`Failed to load projects: ${projectsError.message}`);
  }

  const projects = (projectsData ?? []) as Pick<
    ProjectRow,
    "id" | "name" | "color"
  >[];
  const projectById = new Map(projects.map((project) => [project.id, project]));

  const canUseTeamScope =
    access.scopes["projects.view"] === "team" ||
    access.scopes["projects.view"] === "all";
  const canUseAllScope = access.scopes["projects.view"] === "all";

  const scope: MyTasksFilters["scope"] =
    filters.scope === "all" && canUseAllScope
      ? "all"
      : filters.scope === "team" && canUseTeamScope
        ? "team"
        : "me";

  const ownDepartmentId =
    directory.membersByUser.get(access.userId)?.departmentId ?? null;
  const assignmentUserIds =
    scope === "all"
      ? null
      : scope === "team"
        ? [
            ...new Set([
              access.userId,
              ...[...directory.membersByUser.entries()]
                .filter(([, membership]) =>
                  membership.departmentId
                    ? access.teamDepartmentIds.includes(
                        membership.departmentId,
                      ) || membership.departmentId === ownDepartmentId
                    : false,
                )
                .map(([userId]) => userId),
            ]),
          ]
        : [access.userId];
  const assignmentDepartmentIds =
    scope === "all"
      ? null
      : scope === "team"
        ? [...new Set([...access.teamDepartmentIds, ownDepartmentId].filter(
            (id): id is string => Boolean(id),
          ))]
        : ownDepartmentId
          ? [ownDepartmentId]
          : [];

  let assignedTaskIds: Set<string> | null = null;
  let assignmentTableAvailable = true;
  if (scope !== "all") {
    let userAssignmentsQuery = supabase
      .from("project_task_members")
      .select("task_id");
    userAssignmentsQuery =
      assignmentUserIds && assignmentUserIds.length > 0
        ? userAssignmentsQuery.in("user_id", assignmentUserIds)
        : userAssignmentsQuery.limit(0);

    let teamAssignmentsQuery = supabase
      .from("project_task_members")
      .select("task_id");
    teamAssignmentsQuery =
      assignmentDepartmentIds && assignmentDepartmentIds.length > 0
        ? teamAssignmentsQuery.in("department_id", assignmentDepartmentIds)
        : teamAssignmentsQuery.limit(0);

    const [userAssignments, teamAssignments] = await Promise.all([
      userAssignmentsQuery,
      teamAssignmentsQuery,
    ]);
    const assignmentErrors = [
      userAssignments.error,
      teamAssignments.error,
    ];
    for (const error of assignmentErrors) {
      if (error && !isMissingRelation(error)) {
        throw new Error(`Failed to load task assignments: ${error.message}`);
      }
    }

    assignmentTableAvailable = !assignmentErrors.some((error) =>
      isMissingRelation(error),
    );
    assignedTaskIds = new Set([
      ...(userAssignments.data ?? []).map((row) => row.task_id),
      ...(teamAssignments.data ?? []).map((row) => row.task_id),
    ]);

    if (assignmentUserIds && assignmentUserIds.length > 0) {
      const { data: legacyAssignments, error: legacyError } = await supabase
        .from("project_tasks")
        .select("id")
        .in("assignee_id", assignmentUserIds);
      if (legacyError && !isMissingRelation(legacyError)) {
        throw new Error(
          `Failed to load task assignees: ${legacyError.message}`,
        );
      }
      for (const row of legacyAssignments ?? []) {
        assignedTaskIds.add(row.id);
      }
    }
  }

  let query = supabase
    .from("project_tasks")
    .select("*")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(500);

  if (assignedTaskIds) {
    if (assignedTaskIds.size === 0) {
      query = query.limit(0);
    } else {
      query = query.in("id", [...assignedTaskIds]);
    }
  }
  if (filters.project !== "all") {
    query = query.eq(
      "project_id",
      UUID.test(filters.project) ? filters.project : EMPTY_UUID,
    );
  }

  const { data, error } = await query;
  if (error && !isMissingRelation(error)) {
    throw new Error(`Failed to load tasks: ${error.message}`);
  }

  const taskRows = isMissingRelation(error)
    ? []
    : ((data ?? []) as TaskRow[]);
  const taskMetadata = await loadTaskMetadata(
    supabase,
    projects.map((project) => project.id),
    taskRows,
  );
  const commentPreviews = await loadTaskCommentPreviews(
    supabase,
    taskRows.map((task) => task.id),
    directory,
  );
  const workflowAvailable =
    taskMetadata.workflowAvailable && assignmentTableAvailable;

  // Stats describe the current scope (me/team/all + project), while the list
  // below also applies the status/priority/due/search filters.
  const scoped = taskRows.map((task) => {
    const item = toTaskItem(
      task,
      projectById.get(task.project_id),
      directory,
      taskMetadata,
      access.userId,
    );
    const comments = commentPreviews.byTaskId.get(task.id);
    return {
      ...item,
      commentCount: comments?.commentCount ?? 0,
      recentComments: comments?.comments ?? [],
      hasUnreadActivity: comments?.hasUnreadActivity ?? false,
    };
  });
  const scopedOpen = scoped.filter((task) => task.status !== "done");
  const weekEnd = addDaysToIsoDate(todayIso, 7);

  const tasks = sortTasks(
    scoped.filter((task) => {
      if (filters.status === "open") {
        if (task.status === "done") return false;
      } else if (filters.status !== "all" && task.status !== filters.status) {
        return false;
      }

      if (filters.priority !== "all" && task.priority !== filters.priority) {
        return false;
      }

      if (filters.due === "overdue") {
        if (!task.dueDate || task.dueDate >= todayIso) return false;
      } else if (filters.due === "today") {
        if (task.dueDate !== todayIso) return false;
      } else if (filters.due === "week") {
        if (
          !task.dueDate ||
          task.dueDate < todayIso ||
          task.dueDate > weekEnd
        ) {
          return false;
        }
      } else if (filters.due === "none") {
        if (task.dueDate) return false;
      }

      return matchesQuery(filters.q, [task.title, task.description]);
    }),
  );
  const mentionNotifications =
    await loadProjectTaskMentionNotifications(supabase, directory);

  return {
    available: true,
    workflowAvailable,
    commentPreviewsAvailable: commentPreviews.available,
    unreadActivityAvailable: commentPreviews.unreadActivityAvailable,
    filters: { ...filters, scope },
    tasks,
    projects: projects.map(({ id, name }) => ({ id, name })),
    stats: {
      open: scopedOpen.length,
      overdue: scopedOpen.filter(
        (task) => task.dueDate !== null && task.dueDate < todayIso,
      ).length,
      today: scopedOpen.filter((task) => task.dueDate === todayIso).length,
      done: scoped.filter((task) => task.status === "done").length,
    },
    canUseTeamScope,
    canUseAllScope,
    mentionNotificationsAvailable: mentionNotifications.available,
    mentionNotifications: mentionNotifications.notifications,
    todayIso,
  };
}
