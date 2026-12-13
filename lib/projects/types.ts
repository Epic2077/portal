/** Client-safe project + todo list types and labels. */

export const PROJECT_TASK_ATTACHMENT_BUCKET = "project-task-attachments";
export const MAX_PROJECT_TASK_ATTACHMENTS = 20;
export const MAX_PROJECT_TASK_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const PROJECT_TASK_ATTACHMENT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "application/zip",
] as const;

export const PROJECT_TASK_STATUSES = ["todo", "doing", "done"] as const;
export type ProjectTaskStatus = (typeof PROJECT_TASK_STATUSES)[number];

export const PROJECT_TASK_STATUS_LABELS: Record<ProjectTaskStatus, string> = {
  todo: "برای انجام",
  doing: "در حال انجام",
  done: "انجام شده",
};

export const PROJECT_TASK_STATUS_TONES: Record<ProjectTaskStatus, string> = {
  todo: "border-border bg-muted text-muted-foreground",
  doing:
    "border-sky-300/60 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-300",
  done:
    "border-emerald-300/60 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300",
};

export const PROJECT_PRIORITIES = [
  "force",
  "very_important",
  "important",
  "normal",
  "not_so_important",
  "not_important",
  "lowest",
] as const;
export type ProjectPriority = (typeof PROJECT_PRIORITIES)[number];

export const PROJECT_PRIORITY_LABELS: Record<ProjectPriority, string> = {
  force: "اجباری",
  very_important: "خیلی مهم",
  important: "مهم",
  normal: "معمولی",
  not_so_important: "کم‌اهمیت",
  not_important: "غیرمهم",
  lowest: "کمترین اولویت",
};

export const PROJECT_PRIORITY_TONES: Record<ProjectPriority, string> = {
  force:
    "border-rose-400/70 bg-rose-100 text-rose-800 dark:border-rose-400/40 dark:bg-rose-400/15 dark:text-rose-200",
  very_important:
    "border-orange-300/70 bg-orange-50 text-orange-800 dark:border-orange-400/30 dark:bg-orange-400/10 dark:text-orange-200",
  important:
    "border-amber-300/60 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300",
  normal: "border-border bg-background text-foreground",
  not_so_important:
    "border-slate-300/60 bg-slate-50 text-slate-600 dark:border-slate-400/20 dark:bg-slate-400/5 dark:text-slate-300",
  not_important: "border-border bg-muted/50 text-muted-foreground",
  lowest: "border-border bg-muted/30 text-muted-foreground/70",
};

export function isProjectTaskStatus(value: unknown): value is ProjectTaskStatus {
  return PROJECT_TASK_STATUSES.includes(value as ProjectTaskStatus);
}

export function toProjectTaskStatus(value: unknown): ProjectTaskStatus {
  return isProjectTaskStatus(value) ? value : "todo";
}

export function isProjectPriority(value: unknown): value is ProjectPriority {
  return PROJECT_PRIORITIES.includes(value as ProjectPriority);
}

export function toProjectPriority(value: unknown): ProjectPriority {
  if (isProjectPriority(value)) return value;
  if (value === "urgent") return "force";
  if (value === "high") return "very_important";
  if (value === "low") return "not_important";
  return "normal";
}

export const PROJECT_PRIORITY_RANK: Record<ProjectPriority, number> = {
  force: 0,
  very_important: 1,
  important: 2,
  normal: 3,
  not_so_important: 4,
  not_important: 5,
  lowest: 6,
};

export const PROJECT_COLORS = [
  { value: "#0f766e", label: "سبز تیره" },
  { value: "#0d9488", label: "فیروزه‌ای" },
  { value: "#2563eb", label: "آبی" },
  { value: "#7c3aed", label: "بنفش" },
  { value: "#db2777", label: "صورتی" },
  { value: "#dc2626", label: "قرمز" },
  { value: "#ea580c", label: "نارنجی" },
  { value: "#ca8a04", label: "طلایی" },
  { value: "#475569", label: "خاکستری" },
] as const;

export const PROJECT_ICONS = [
  "📁",
  "🚀",
  "🎯",
  "💡",
  "🛠️",
  "📊",
  "🎨",
  "🌐",
  "🏗️",
  "📣",
  "🧪",
  "📦",
  "🤝",
  "💰",
  "📚",
  "🧭",
] as const;

export type ProjectPersonOption = {
  id: string;
  fullName: string;
  department: string | null;
  role: string;
};

export type ProjectTeamOption = {
  id: string;
  name: string;
  memberCount: number;
};

export type ProjectFormOptions = {
  people: ProjectPersonOption[];
  teams: ProjectTeamOption[];
};

export type ProjectPersonPreview = {
  id: string;
  fullName: string;
};

export type ProjectColumn = {
  id: string;
  name: string;
  status: ProjectTaskStatus;
  position: number;
  isDefault: boolean;
};

export type ProjectTaskAssignee = {
  kind: "user" | "team";
  id: string;
  name: string;
};

export type ProjectSummary = {
  id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string;
  status: "active" | "archived";
  createdById: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  memberCount: number;
  teamNames: string[];
  people: ProjectPersonPreview[];
  taskTotal: number;
  taskDone: number;
};

export type ProjectTaskItem = {
  id: string;
  projectId: string;
  projectName: string | null;
  projectColor: string | null;
  columnId: string;
  columnName: string;
  title: string;
  description: string | null;
  status: ProjectTaskStatus;
  priority: ProjectPriority;
  assigneeId: string | null;
  assigneeName: string | null;
  assignedUserIds: string[];
  assignedTeamIds: string[];
  assignees: ProjectTaskAssignee[];
  dueDate: string | null;
  dueTime: string | null;
  completedAt: string | null;
  trackedSeconds: number;
  activeTimerStartedAt: string | null;
  createdAt: string;
  createdById: string | null;
  createdByName: string | null;
  commentCount: number;
  recentComments: ProjectTaskCommentPreview[];
  hasUnreadActivity: boolean;
};

export type ProjectMemberEntry = {
  membershipId: string | null;
  kind: "user" | "team";
  id: string;
  name: string;
  department: string | null;
  memberCount: number;
};

export type ProjectsFilters = {
  q: string;
  scope: "visible" | "member" | "owner";
  status: "active" | "archived" | "all";
};

export type ProjectTimerProject = {
  id: string;
  name: string;
};

export type ProjectTimerTask = {
  id: string;
  title: string;
};

export type ProjectActiveTimer = {
  taskId: string;
  taskTitle: string;
  projectId: string;
  projectName: string;
  startedAt: string;
};

export type ProjectTimerSummary = {
  totalSeconds: number;
  activeTimerCount: number;
  calculatedAt: string;
};

export type ProjectTimerPickerData = {
  project: ProjectTimerProject;
  tasks: ProjectTimerTask[];
  taskCount: number;
  summary: ProjectTimerSummary | null;
};

export type ProjectsDashboardData = {
  /** False until the projects migration has been applied. */
  available: boolean;
  filters: ProjectsFilters;
  projects: ProjectSummary[];
  timerAvailable: boolean;
  timerProjects: ProjectTimerProject[];
  activeTimer: ProjectActiveTimer | null;
  stats: {
    active: number;
    archived: number;
    owned: number;
    openTasks: number;
  };
};

export type ProjectDetail = {
  project: ProjectSummary;
  workflowAvailable: boolean;
  commentPreviewsAvailable: boolean;
  unreadActivityAvailable: boolean;
  columns: ProjectColumn[];
  people: ProjectMemberEntry[];
  teams: ProjectMemberEntry[];
  /** Everyone who can be assigned (direct members + team members + creator). */
  assignablePeople: ProjectPersonPreview[];
  assignableTeams: ProjectTeamOption[];
  tasks: ProjectTaskItem[];
  formOptions: ProjectFormOptions;
  canManage: boolean;
  viewerId: string;
  todayIso: string;
};

export type ProjectTaskComment = {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
  mentionedPeople: ProjectPersonPreview[];
};

export type ProjectTaskCommentPreview = {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
};

export type ProjectTaskAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string | null;
  uploadedByName: string;
  createdAt: string;
  downloadUrl: string | null;
  canDelete: boolean;
};

export type ProjectTaskActivityItem = {
  id: number;
  eventType: string;
  actorName: string;
  occurredAt: string;
  fromColumnName: string | null;
  toColumnName: string | null;
  fromStatus: ProjectTaskStatus | null;
  toStatus: ProjectTaskStatus | null;
};

export type ProjectTaskMentionNotification = {
  id: string;
  taskId: string;
  projectId: string;
  taskTitle: string;
  projectName: string;
  commentBody: string;
  authorName: string;
  createdAt: string;
};

export type ProjectTaskCollaborationData = {
  collaborationAvailable: boolean;
  activityAvailable: boolean;
  activityReadAvailable: boolean;
  project: {
    id: string;
    name: string;
    color: string;
  };
  task: {
    id: string;
    title: string;
    description: string | null;
    status: ProjectTaskStatus;
    priority: ProjectPriority;
    dueDate: string | null;
    dueTime: string | null;
    columnName: string;
    createdAt: string;
    createdByName: string;
    hasUnreadActivity: boolean;
  };
  comments: ProjectTaskComment[];
  attachments: ProjectTaskAttachment[];
  activity: ProjectTaskActivityItem[];
  mentionablePeople: ProjectPersonPreview[];
  canManage: boolean;
  viewerId: string;
  todayIso: string;
};

export type ProjectTaskFilters = {
  q: string;
  status: "open" | "todo" | "doing" | "done" | "all";
  priority: "all" | ProjectPriority;
  due: "any" | "overdue" | "today" | "week" | "none";
  assignee: string;
};

export type MyTasksFilters = ProjectTaskFilters & {
  project: string;
  scope: "me" | "team" | "all";
};

export type MyTasksData = {
  available: boolean;
  workflowAvailable: boolean;
  commentPreviewsAvailable: boolean;
  unreadActivityAvailable: boolean;
  filters: MyTasksFilters;
  tasks: ProjectTaskItem[];
  assignees: ProjectTaskAssignee[];
  projects: { id: string; name: string }[];
  mentionNotificationsAvailable: boolean;
  mentionNotifications: ProjectTaskMentionNotification[];
  stats: {
    open: number;
    overdue: number;
    today: number;
    done: number;
  };
  canUseTeamScope: boolean;
  canUseAllScope: boolean;
  todayIso: string;
};

export type ProjectActivityPeriod = "daily" | "weekly" | "monthly";
export type ProjectActivityScope = "me" | "team" | "all";

export const PROJECT_ACTIVITY_PERIOD_LABELS: Record<
  ProjectActivityPeriod,
  string
> = {
  daily: "گزارش روزانه",
  weekly: "گزارش هفتگی",
  monthly: "گزارش ماهانه",
};

export const PROJECT_ACTIVITY_SCOPE_LABELS: Record<
  ProjectActivityScope,
  string
> = {
  me: "فعالیت‌های من",
  team: "فعالیت‌های تیم من",
  all: "همه فعالیت‌ها",
};

export type ProjectActivityFilters = {
  period: ProjectActivityPeriod;
  date: string;
  scope: ProjectActivityScope;
  /** Person ID, "me" for the viewer, or null for all people in the chosen scope. */
  member: string | null;
};

export type ProjectActivityRange = {
  startDate: string;
  endDate: string;
  endExclusiveDate: string;
  startAt: string;
  endAt: string;
  label: string;
};

export type ProjectActivityEvent = {
  id: number;
  projectId: string | null;
  projectName: string | null;
  taskId: string | null;
  taskTitle: string | null;
  actorId: string | null;
  actorName: string;
  eventType: string;
  action: string;
  occurredAt: string;
  fromColumnName: string | null;
  toColumnName: string | null;
  toStatus: string | null;
  details: string | null;
};

export type ProjectActivityTimeEntry = {
  id: string;
  projectId: string | null;
  projectName: string | null;
  taskId: string;
  taskTitle: string;
  taskDescription: string | null;
  userId: string | null;
  actorName: string;
  startedAt: string;
  stoppedAt: string | null;
  active: boolean;
  seconds: number;
};

export type ProjectActivityPersonRef = {
  id: string;
  fullName: string;
  department: string | null;
  role: string;
};

export type ProjectActivityCompletedTask = {
  eventId: number;
  taskId: string | null;
  taskTitle: string;
  projectId: string | null;
  projectName: string | null;
  completedAt: string;
  trackedSeconds: number;
};

/** One person's automatic daily worklog, grouped from events + timers. */
export type ProjectActivityPerson = ProjectActivityPersonRef & {
  trackedSeconds: number;
  completedTasks: ProjectActivityCompletedTask[];
  timeEntries: ProjectActivityTimeEntry[];
  events: ProjectActivityEvent[];
  eventCount: number;
  commentCount: number;
};

/** Time a person spent on one project during the report day. */
export type HrProjectTime = {
  projectId: string | null;
  projectName: string;
  seconds: number;
};

/** One task in the HR daily report with the state it had at the end of the day. */
export type HrTaskRow = {
  taskId: string;
  title: string;
  projectId: string | null;
  projectName: string;
  columnName: string;
  status: ProjectTaskStatus;
  seconds: number;
  dueDate: string | null;
  dueTime: string | null;
  /** When the task was created (used for tasks that are still open). */
  createdAt: string | null;
  /** Earliest tracked session start for this person on the report day. */
  startedAt: string | null;
  /** Completion time: the report day's `done` move, else the task's own. */
  finishedAt: string | null;
  /** Due date passed before the report day and the task was not done. */
  overdue: boolean;
  /** Completed on the report day. */
  completedToday: boolean;
};

export type HrMissedDeadline = {
  taskId: string;
  title: string;
  projectId: string | null;
  projectName: string;
  dueDate: string;
  columnName: string;
  daysLate: number;
};

export type HrPersonReport = ProjectActivityPersonRef & {
  totalSeconds: number;
  projectTimes: HrProjectTime[];
  tasks: HrTaskRow[];
  missedDeadlines: HrMissedDeadline[];
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  trackedTaskCount: number;
};

/** HR-ready daily report: what each person worked on and what slipped. */
export type HrDailyReport = {
  isoDate: string;
  people: HrPersonReport[];
  projectTotals: HrProjectTime[];
  totals: {
    seconds: number;
    completed: number;
    inProgress: number;
    notStarted: number;
    missed: number;
    people: number;
    projects: number;
  };
};

export type ProjectActivityAnalyticsData = {
  available: boolean;
  eventsAvailable: boolean;
  timersAvailable: boolean;
  commentDetailsAvailable: boolean;
  filters: ProjectActivityFilters;
  range: ProjectActivityRange;
  canUseTeamScope: boolean;
  canUseAllScope: boolean;
  /** Authenticated viewer; used to label and preserve the default "me" filter. */
  viewerId: string;
  /** People inside the selected scope, for the person filter. */
  visiblePeople: ProjectActivityPersonRef[];
  /** The person the report is narrowed to, when any. */
  selectedMemberId: string | null;
  events: ProjectActivityEvent[];
  timeEntries: ProjectActivityTimeEntry[];
  /** Structured HR report; only built for the daily period. */
  hr: HrDailyReport | null;
  summary: {
    eventCount: number;
    commentCount: number;
    completedTaskCount: number;
    projectCount: number;
    trackedSeconds: number;
  };
};

export function taskDueState(
  dueDate: string | null,
  todayIso: string,
): "overdue" | "today" | "soon" | "later" | "none" {
  if (!dueDate) return "none";

  if (dueDate < todayIso) return "overdue";
  if (dueDate === todayIso) return "today";

  const day = 24 * 60 * 60 * 1000;
  const diff = Math.round(
    (Date.parse(`${dueDate}T00:00:00Z`) -
      Date.parse(`${todayIso}T00:00:00Z`)) /
      day,
  );

  return diff <= 7 ? "soon" : "later";
}

export const PROJECT_DUE_FILTER_LABELS: Record<
  ProjectTaskFilters["due"],
  string
> = {
  any: "همه مهلت‌ها",
  overdue: "عقب‌افتاده",
  today: "امروز",
  week: "این هفته",
  none: "بدون تاریخ",
};
