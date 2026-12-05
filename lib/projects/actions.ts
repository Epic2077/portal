"use server";

import { redirect } from "next/navigation";

import type { AdminFormState } from "@/lib/admin/types";
import { orgBasePath, revalidateOrg } from "@/lib/auth/org-path";
import { getMyAccess } from "@/lib/auth/permissions";
import { getProjectTimerPickerData } from "@/lib/data/projects";
import {
  PROJECT_TASK_ATTACHMENT_BUCKET,
  PROJECT_PRIORITIES,
  PROJECT_TASK_STATUSES,
  type ProjectTimerPickerData,
  type ProjectPriority,
  type ProjectTaskStatus,
} from "@/lib/projects/types";
import { isMissingRelation } from "@/lib/data/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HEX = /^#[0-9a-f]{6}$/i;

function field(formData: FormData, name: string, max: number): string {
  return String(formData.get(name) ?? "")
    .trim()
    .slice(0, max);
}

function messageOf(error: unknown): string {
  if (typeof error === "object" && error && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return String(error ?? "");
}

function friendlyError(error: unknown): string {
  const message = messageOf(error);
  if (message.includes("creator_member")) {
    return "سازنده پروژه را نمی‌توان از اعضا حذف کرد.";
  }
  if (message.includes("not_allowed")) {
    return "دسترسی لازم برای این تغییر را ندارید.";
  }
  if (message.includes("project_name_invalid")) {
    return "نام پروژه باید بین ۲ تا ۱۲۰ نویسه باشد.";
  }
  if (message.includes("project_members_too_many")) {
    return "تعداد اعضای انتخاب‌شده بیش از حد مجاز است.";
  }
  if (message.includes("task_project_locked")) {
    return "جابه‌جایی کار بین پروژه‌ها مجاز نیست.";
  }
  if (message.includes("project_column_invalid")) {
    return "ستون انتخاب‌شده دیگر در این پروژه وجود ندارد.";
  }
  if (message.includes("project_column_limit")) {
    return "هر پروژه حداکثر ۲۰ ستون می‌تواند داشته باشد.";
  }
  if (message.includes("project_column_name_invalid")) {
    return "نام ستون باید بین ۱ تا ۵۰ نویسه باشد.";
  }
  if (message.includes("project_column_name_taken")) {
    return "ستونی با این نام در پروژه وجود دارد.";
  }
  if (message.includes("project_default_column_locked")) {
    return "ستون‌های اصلی را نمی‌توان حذف کرد.";
  }
  if (message.includes("task_member_not_in_project")) {
    return "یکی از افراد انتخاب‌شده عضو این پروژه نیست.";
  }
  if (message.includes("task_team_not_in_project")) {
    return "یکی از تیم‌های انتخاب‌شده به این پروژه اضافه نشده است.";
  }
  if (message.includes("task_members_too_many")) {
    return "تعداد افراد یا تیم‌های انتخاب‌شده بیش از حد مجاز است.";
  }
  if (message.includes("task_due_time_requires_date")) {
    return "برای تعیین ساعت، ابتدا تاریخ مهلت را انتخاب کنید.";
  }
  if (message.includes("timer_task_completed")) {
    return "برای کار انجام‌شده نمی‌توان زمان‌سنج را شروع کرد.";
  }
  if (message.includes("task_timer_not_running")) {
    return "زمان‌سنج این کار فعال نیست.";
  }
  if (message.includes("row-level security") || message.includes("42501")) {
    return "دسترسی لازم برای این تغییر را ندارید.";
  }
  return "انجام عملیات ممکن نشد. دوباره تلاش کنید.";
}

function toLegacyPriority(
  priority: ProjectPriority,
): "low" | "normal" | "high" | "urgent" {
  if (priority === "force") return "urgent";
  if (priority === "very_important" || priority === "important") return "high";
  if (priority === "normal") return "normal";
  return "low";
}

async function requireProjectsView() {
  const access = await getMyAccess();
  if (!access.hasAccess("projects.view")) {
    return { error: "دسترسی بخش پروژه‌ها را ندارید." } as const;
  }
  return { access } as const;
}

export async function getProjectTimerPickerDataAction(
  projectId: string,
): Promise<{ data: ProjectTimerPickerData | null; error?: string }> {
  const context = await requireProjectsView();
  if ("error" in context) {
    return { data: null, error: context.error };
  }
  if (!UUID.test(projectId)) {
    return { data: null, error: "شناسه پروژه معتبر نیست." };
  }

  const data = await getProjectTimerPickerData(projectId);
  if (!data) {
    return { data: null, error: "پروژه پیدا نشد یا اجازه دسترسی ندارید." };
  }
  return { data };
}

function parseIdArray(
  formData: FormData,
  name: string,
): string[] | { error: string } {
  const raw = String(formData.get(name) ?? "").trim();
  if (!raw) return [];

  // Single-select member forms send one id; the composer sends a JSON array.
  if (!raw.startsWith("[")) {
    return UUID.test(raw) ? [raw] : { error: "انتخاب اعضا معتبر نیست." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: "انتخاب اعضا معتبر نیست." };
  }

  if (!Array.isArray(parsed)) {
    return { error: "انتخاب اعضا معتبر نیست." };
  }

  const ids = parsed
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);

  if (ids.some((id) => !UUID.test(id))) {
    return { error: "شناسه یکی از اعضا معتبر نیست." };
  }

  return [...new Set(ids)];
}

function parseTaskAssignments(
  formData: FormData,
): { userIds: string[]; departmentIds: string[] } | { error: string } {
  const readMany = (name: string): string[] | { error: string } => {
    const values = formData.getAll(name);
    if (values.length > 200) {
      return { error: "تعداد افراد یا تیم‌های انتخاب‌شده بیش از حد مجاز است." };
    }

    const ids: string[] = [];
    for (const value of values) {
      if (typeof value !== "string") {
        return { error: "انتخاب اعضا معتبر نیست." };
      }
      const id = value.trim();
      if (!id || !UUID.test(id)) {
        return { error: "شناسه یکی از اعضا معتبر نیست." };
      }
      ids.push(id);
    }
    return [...new Set(ids)];
  };

  if (!formData.has("assignment_mode")) {
    const legacyUserId = field(formData, "assignee_id", 40);
    if (legacyUserId && !UUID.test(legacyUserId)) {
      return { error: "مسئول کار معتبر نیست." };
    }
    return {
      userIds: legacyUserId ? [legacyUserId] : [],
      departmentIds: [],
    };
  }

  const userIds = readMany("assigned_user_ids");
  if ("error" in userIds) return userIds;
  const departmentIds = readMany("assigned_department_ids");
  if ("error" in departmentIds) return departmentIds;
  if (userIds.length > 100 || departmentIds.length > 50) {
    return { error: "تعداد افراد یا تیم‌های انتخاب‌شده بیش از حد مجاز است." };
  }

  return { userIds, departmentIds };
}

export async function createProject(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const name = field(formData, "name", 120);
  const description = field(formData, "description", 2000);
  const color = field(formData, "color", 7) || "#0f766e";
  const icon = field(formData, "icon", 16) || "📁";

  if (name.length < 2) {
    return { error: "نام پروژه را وارد کنید." };
  }
  if (!HEX.test(color)) {
    return { error: "رنگ پروژه معتبر نیست." };
  }

  const departments = parseIdArray(formData, "team_ids");
  if ("error" in departments) return { error: departments.error };
  const users = parseIdArray(formData, "user_ids");
  if ("error" in users) return { error: users.error };

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_project", {
    p_name: name,
    p_description: description,
    p_color: color,
    p_icon: icon,
    p_department_ids: departments,
    p_user_ids: users.filter((userId) => userId !== context.access.userId),
  });

  if (error || !id) {
    console.error("createProject failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  const base = await orgBasePath();
  redirect(`${base}/projects/${id}`);
}

export async function updateProject(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "id", 40);
  const name = field(formData, "name", 120);
  const description = field(formData, "description", 2000);
  const color = field(formData, "color", 7);
  const icon = field(formData, "icon", 16) || "📁";

  if (!UUID.test(id) || name.length < 2) {
    return { error: "اطلاعات پروژه معتبر نیست." };
  }
  if (!HEX.test(color)) {
    return { error: "رنگ پروژه معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_project", {
    p_id: id,
    p_name: name,
    p_description: description,
    p_color: color,
    p_icon: icon,
  });

  if (error) {
    console.error("updateProject failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "پروژه به‌روزرسانی شد." };
}

export async function setProjectArchived(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "id", 40);
  const archived = String(formData.get("archived") ?? "") === "true";

  if (!UUID.test(id)) {
    return { error: "شناسه پروژه معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_project_archived", {
    p_id: id,
    p_archived: archived,
  });

  if (error) {
    console.error("setProjectArchived failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return {
    ok: archived ? "پروژه بایگانی شد." : "پروژه از بایگانی خارج شد.",
  };
}

export async function addProjectMembers(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "id", 40);
  if (!UUID.test(id)) {
    return { error: "شناسه پروژه معتبر نیست." };
  }

  const departments = parseIdArray(formData, "team_ids");
  if ("error" in departments) return { error: departments.error };
  const users = parseIdArray(formData, "user_ids");
  if ("error" in users) return { error: users.error };

  if (departments.length === 0 && users.length === 0) {
    return { error: "یک تیم یا یک نفر را انتخاب کنید." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_project_members", {
    p_id: id,
    p_department_ids: departments,
    p_user_ids: users,
  });

  if (error) {
    console.error("addProjectMembers failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "اعضای پروژه به‌روزرسانی شد." };
}

export async function removeProjectMember(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const memberId = field(formData, "member_id", 40);
  if (!UUID.test(memberId)) {
    return { error: "شناسه عضو معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_project_member", {
    p_member_id: memberId,
  });

  if (error) {
    console.error("removeProjectMember failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "عضو از پروژه حذف شد." };
}

function readTaskFields(formData: FormData):
  | {
      title: string;
      description: string;
      priority: ProjectPriority;
      status: ProjectTaskStatus;
      columnId: string | null;
      userIds: string[];
      departmentIds: string[];
      dueDate: string | null;
      dueTime: string | null;
    }
  | { error: string } {
  const title = field(formData, "title", 200);
  const description = field(formData, "description", 4000);
  const priority = field(formData, "priority", 20) || "normal";
  const status = field(formData, "status", 20) || "todo";
  const column = field(formData, "column_id", 40);
  const dueDate = field(formData, "due_date", 10);
  const dueTime = field(formData, "due_time", 8);

  if (title.length < 2) {
    return { error: "عنوان کار را وارد کنید." };
  }
  if (!PROJECT_PRIORITIES.includes(priority as ProjectPriority)) {
    return { error: "اولویت معتبر نیست." };
  }
  if (!PROJECT_TASK_STATUSES.includes(status as ProjectTaskStatus)) {
    return { error: "وضعیت کار معتبر نیست." };
  }
  if (column && !UUID.test(column)) {
    return { error: "ستون انتخاب‌شده معتبر نیست." };
  }
  if (dueDate && !DATE.test(dueDate)) {
    return { error: "تاریخ مهلت معتبر نیست." };
  }
  if (dueTime && !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(dueTime)) {
    return { error: "ساعت مهلت معتبر نیست." };
  }
  if (dueTime && !dueDate) {
    return { error: "برای تعیین ساعت، ابتدا تاریخ مهلت را انتخاب کنید." };
  }

  const assignments = parseTaskAssignments(formData);
  if ("error" in assignments) return assignments;

  return {
    title,
    description,
    priority: priority as ProjectPriority,
    status: status as ProjectTaskStatus,
    columnId: column || null,
    userIds: assignments.userIds,
    departmentIds: assignments.departmentIds,
    dueDate: dueDate || null,
    dueTime: dueTime || null,
  };
}

export async function createProjectTask(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const projectId = field(formData, "project_id", 40);
  if (!UUID.test(projectId)) {
    return { error: "شناسه پروژه معتبر نیست." };
  }

  const parsed = readTaskFields(formData);
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_project_task", {
    p_project_id: projectId,
    p_title: parsed.title,
    p_description: parsed.description || null,
    p_priority: parsed.priority,
    p_column_id: parsed.columnId,
    p_status: parsed.status,
    p_due_date: parsed.dueDate,
    p_due_time: parsed.dueTime,
    p_user_ids: parsed.userIds,
    p_department_ids: parsed.departmentIds,
  });

  if (error && isMissingRelation(error)) {
    const { error: legacyError } = await supabase.from("project_tasks").insert({
      project_id: projectId,
      title: parsed.title,
      description: parsed.description || null,
      priority: toLegacyPriority(parsed.priority),
      status: parsed.status,
      assignee_id: parsed.userIds[0] ?? null,
      due_date: parsed.dueDate,
      created_by: context.access.userId,
    });
    if (legacyError) {
      console.error("createProjectTask legacy fallback failed", legacyError);
      return { error: friendlyError(legacyError) };
    }
  } else if (error) {
    console.error("createProjectTask failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "کار جدید اضافه شد." };
}

export async function updateProjectTask(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "id", 40);
  if (!UUID.test(id)) {
    return { error: "شناسه کار معتبر نیست." };
  }

  const parsed = readTaskFields(formData);
  if ("error" in parsed) return { error: parsed.error };
  const supabase = await createClient();
  if (!parsed.columnId) {
    const { error } = await supabase
      .from("project_tasks")
      .update({
        title: parsed.title,
        description: parsed.description || null,
        priority: toLegacyPriority(parsed.priority),
        status: parsed.status,
        assignee_id: parsed.userIds[0] ?? null,
        due_date: parsed.dueDate,
      })
      .eq("id", id);
    if (error) {
      console.error("updateProjectTask legacy update failed", error);
      return { error: friendlyError(error) };
    }

    await revalidateOrg();
    return { ok: "کار به‌روزرسانی شد." };
  }

  const { error } = await supabase.rpc("update_project_task", {
    p_task_id: id,
    p_title: parsed.title,
    p_description: parsed.description || null,
    p_priority: parsed.priority,
    p_column_id: parsed.columnId,
    p_due_date: parsed.dueDate,
    p_due_time: parsed.dueTime,
    p_user_ids: parsed.userIds,
    p_department_ids: parsed.departmentIds,
  });

  if (error && isMissingRelation(error)) {
    const { error: legacyError } = await supabase
      .from("project_tasks")
      .update({
        title: parsed.title,
        description: parsed.description || null,
        priority: toLegacyPriority(parsed.priority),
        status: parsed.status,
        assignee_id: parsed.userIds[0] ?? null,
        due_date: parsed.dueDate,
      })
      .eq("id", id);
    if (legacyError) {
      console.error("updateProjectTask legacy fallback failed", legacyError);
      return { error: friendlyError(legacyError) };
    }
  } else if (error) {
    console.error("updateProjectTask failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "کار به‌روزرسانی شد." };
}

export async function setProjectTaskStatus(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "id", 40);
  const columnId = field(formData, "column_id", 40);
  const status = field(formData, "status", 20);

  if (!UUID.test(id)) {
    return { error: "اطلاعات کار معتبر نیست." };
  }

  const supabase = await createClient();
  let error: { message: string } | null = null;
  if (columnId) {
    if (!UUID.test(columnId)) {
      return { error: "ستون انتخاب‌شده معتبر نیست." };
    }
    const result = await supabase.rpc("move_project_task", {
      p_task_id: id,
      p_column_id: columnId,
    });
    error = result.error;
  } else {
    if (!PROJECT_TASK_STATUSES.includes(status as ProjectTaskStatus)) {
      return { error: "اطلاعات کار معتبر نیست." };
    }
    const result = await supabase
      .from("project_tasks")
      .update({ status: status as ProjectTaskStatus })
      .eq("id", id);
    error = result.error;
  }

  if (error) {
    console.error("setProjectTaskStatus failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return {
    ok:
      status === "done"
        ? "کار انجام شد."
        : status === "todo"
          ? "کار به فهرست انجام‌نشده برگشت."
          : "وضعیت کار به‌روزرسانی شد.",
  };
}

export async function createProjectColumn(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const projectId = field(formData, "project_id", 40);
  const name = field(formData, "name", 50);
  const status = field(formData, "workflow_status", 20);
  if (
    !UUID.test(projectId) ||
    name.length === 0 ||
    !PROJECT_TASK_STATUSES.includes(status as ProjectTaskStatus)
  ) {
    return { error: "اطلاعات ستون معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_project_column", {
    p_project_id: projectId,
    p_name: name,
    p_workflow_status: status as ProjectTaskStatus,
  });
  if (error) {
    console.error("createProjectColumn failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "ستون جدید اضافه شد." };
}

export async function renameProjectColumn(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "column_id", 40);
  const name = field(formData, "name", 50);
  if (!UUID.test(id) || name.length === 0) {
    return { error: "اطلاعات ستون معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("rename_project_column", {
    p_column_id: id,
    p_name: name,
  });
  if (error) {
    console.error("renameProjectColumn failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "نام ستون ذخیره شد." };
}

export async function moveProjectColumn(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "column_id", 40);
  const direction = field(formData, "direction", 2);
  if (!UUID.test(id) || (direction !== "-1" && direction !== "1")) {
    return { error: "اطلاعات جابه‌جایی ستون معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("move_project_column", {
    p_column_id: id,
    p_direction: Number(direction),
  });
  if (error) {
    console.error("moveProjectColumn failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "ترتیب ستون‌ها به‌روزرسانی شد." };
}

export async function deleteProjectColumn(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "column_id", 40);
  if (!UUID.test(id)) {
    return { error: "شناسه ستون معتبر نیست." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_project_column", {
    p_column_id: id,
  });
  if (error) {
    console.error("deleteProjectColumn failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { ok: "ستون حذف و کارهایش به ستون اصلی منتقل شدند." };
}

export async function startProjectTaskTimer(
  taskId: string,
): Promise<{ startedAt?: string; error?: string }> {
  const context = await requireProjectsView();
  if ("error" in context) return context;
  if (!UUID.test(taskId)) {
    return { error: "شناسه کار معتبر نیست." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_project_task_timer", {
    p_task_id: taskId,
  });
  if (error || !data) {
    console.error("startProjectTaskTimer failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { startedAt: data };
}

export async function stopProjectTaskTimer(
  taskId: string,
): Promise<{ elapsedSeconds?: number; error?: string }> {
  const context = await requireProjectsView();
  if ("error" in context) return context;
  if (!UUID.test(taskId)) {
    return { error: "شناسه کار معتبر نیست." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("stop_project_task_timer", {
    p_task_id: taskId,
  });
  if (error || data === null) {
    console.error("stopProjectTaskTimer failed", error);
    return { error: friendlyError(error) };
  }

  await revalidateOrg();
  return { elapsedSeconds: data };
}

export async function deleteProjectTask(
  _state: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const context = await requireProjectsView();
  if ("error" in context) return context;

  const id = field(formData, "id", 40);
  if (!UUID.test(id)) {
    return { error: "شناسه کار معتبر نیست." };
  }

  const supabase = await createClient();
  const { data: attachmentRows, error: attachmentError } = await supabase
    .from("project_task_attachments")
    .select("storage_path")
    .eq("task_id", id);

  if (attachmentError && !isMissingRelation(attachmentError)) {
    console.error("deleteProjectTask attachment lookup failed", attachmentError);
    return { error: "پیوست‌های کار پیش از حذف بارگذاری نشدند." };
  }

  const { error } = await supabase.from("project_tasks").delete().eq("id", id);

  if (error) {
    console.error("deleteProjectTask failed", error);
    return { error: friendlyError(error) };
  }

  const attachmentPaths = (attachmentRows ?? []).map(
    (attachment) => attachment.storage_path,
  );
  if (attachmentPaths.length > 0) {
    try {
      const admin = createAdminClient();
      const { error: storageError } = await admin.storage
        .from(PROJECT_TASK_ATTACHMENT_BUCKET)
        .remove(attachmentPaths);
      if (storageError) {
        console.error("deleteProjectTask attachment cleanup failed", storageError);
        await revalidateOrg();
        return {
          error:
            "کار حذف شد، اما پاک‌سازی فایل‌های پیوست کامل نشد. با مدیر سامانه تماس بگیرید.",
        };
      }
    } catch (cleanupError) {
      console.error("deleteProjectTask attachment cleanup failed", cleanupError);
      await revalidateOrg();
      return {
        error:
          "کار حذف شد، اما پاک‌سازی فایل‌های پیوست کامل نشد. با مدیر سامانه تماس بگیرید.",
      };
    }
  }

  await revalidateOrg();
  return { ok: "کار حذف شد." };
}
