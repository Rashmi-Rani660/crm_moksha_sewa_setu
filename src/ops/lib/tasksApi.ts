import { api } from "./api";

export type TaskKind =
  | "document"
  | "family"
  | "logistics"
  | "checklist"
  | "completion"
  | "meeting"
  | "cremation";

export type TaskStatus =
  | "pending"
  | "in_progress"
  | "overdue"
  | "completed"
  | "declined";

export type TaskPriority = "high" | "medium" | "low";

export type EvidenceKind = "photo" | "video" | "document" | "location";

export interface TaskBodyDetails {
  bodyId: string;
  gender: string;
  approxAge: string;
  handoverBy: string;
}

export interface TaskMediaItem {
  id: string;
  stepIndex?: number;
  kind: EvidenceKind;
  url: string;
  name: string;
  mimeType?: string;
  size?: number;
  gpsLocation?: {
    latitude: number;
    longitude: number;
  };
  addedAt: number;
}

export interface TaskProgress {
  statuses: ("pending" | "in_progress" | "completed")[];
  completedAt: (number | null)[];
  fields: Record<string, string>;
  checks: Record<string, boolean>;
  media: TaskMediaItem[];
  rating?: number;
  feedback?: string;
  submitted: boolean;
  submittedAt?: number;
}

export interface AdminTaskAssignedUser {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  /** STAFF (Moksha Sewa app) or VOLUNTEER (Volunteer app). Older backends send none (= staff). */
  type?: "STAFF" | "VOLUNTEER";
}

/** "Staff" or "Volunteer" for a task's assignee; empty when the task has no assignee left. */
export function assigneeTypeLabel(assignedTo: AdminTask["assignedTo"]): "Staff" | "Volunteer" | "" {
  if (!assignedTo || typeof assignedTo !== "object") return "";
  return assignedTo.type === "VOLUNTEER" ? "Volunteer" : "Staff";
}

export interface AdminTask {
  id: string;
  _id: string;
  taskId: string;
  /** Number shown to people, e.g. TSK/26-27/11/006. Older tasks have none — show taskId. */
  taskNo?: string;
  sewaId: string;
  caseId?: string;
  caseNumber?: string;
  /** null when the staff account was deleted after the task was assigned. */
  assignedTo: AdminTaskAssignedUser | string | null;
  assignedBy?: {
    name: string;
    team: string;
  };
  title: string;
  description: string;
  longDescription?: string;
  subject?: string;
  location: string;
  kind: TaskKind;
  status: TaskStatus;
  rawStatus?: TaskStatus;
  priority: TaskPriority;
  dueAt: number;
  assignedAt: number;
  respondedAt?: number;
  declineReason?: string;
  bodyDetails: TaskBodyDetails;
  evidence?: { kind: EvidenceKind; title: string; min: number }[];
  progress?: TaskProgress;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  taskId?: string;
  sewaId: string;
  /** Case Mongo id or readable case number (MS-2026-000123); optional. */
  caseId?: string;
  assignedTo: string; // User ObjectId
  assignedBy?: {
    name?: string;
    team?: string;
  };
  title: string;
  description: string;
  longDescription?: string;
  subject?: string;
  location: string;
  kind?: TaskKind;
  priority?: TaskPriority;
  dueAt: number; // epoch ms
  bodyDetails: TaskBodyDetails;
}

/** Someone a task can be dispatched to — a staff account (Staff Management) or an active volunteer — with their current load. */
export interface TaskAssignee {
  userId: string;
  /** STAFF works the task in the Moksha Sewa app, VOLUNTEER in the Volunteer app. Older backends send none (= staff). */
  type?: "STAFF" | "VOLUNTEER";
  name: string;
  phone: string;
  /** Staff: employee ID. Volunteer: volunteer code (VOL/...). */
  employeeId: string;
  /** Staff: designation. Volunteer: office-assigned role, else "Volunteer". */
  designation: string;
  /** Staff: department. Volunteer: city. */
  department: string;
  /** Volunteers only: AVAILABLE / BUSY / UNAVAILABLE. */
  availability?: string;
  /** Tasks they have not finished yet (pending + in progress). */
  openTasks: number;
}

export interface AdminTaskListResponse {
  tasks: AdminTask[];
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const tasksApi = {
  list: (params?: { status?: string; search?: string; page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.status && params.status !== "all") q.set("status", params.status);
    if (params?.search) q.set("search", params.search);
    if (params?.page) q.set("page", String(params.page));
    if (params?.limit) q.set("limit", String(params.limit));
    const queryStr = q.toString();
    // The API sends the task array as `data` (paging goes in `meta`), so wrap it for the page.
    return api
      .get<AdminTask[] | AdminTaskListResponse>(`/tasks/admin/all${queryStr ? `?${queryStr}` : ""}`)
      .then((data): AdminTaskListResponse => (Array.isArray(data) ? { tasks: data } : data));
  },

  assignees: () => api.get<TaskAssignee[]>("/tasks/admin/assignees"),

  reassign: (id: string, assignedTo: string, reason?: string) =>
    api.patch<AdminTask>(`/tasks/admin/${id}/reassign`, { assignedTo, reason }),

  getById: (id: string) => api.get<AdminTask>(`/tasks/${id}`),

  create: (input: CreateTaskInput) => api.post<AdminTask>("/tasks/admin/create", input),

  approve: (id: string, remarks?: string) =>
    api.post<AdminTask>(`/tasks/admin/${id}/approve`, { remarks }),

  requestChanges: (id: string, remarks: string) =>
    api.post<AdminTask>(`/tasks/admin/${id}/request-changes`, { remarks }),

  addComment: (id: string, comment: string) =>
    api.post<AdminTask>(`/tasks/admin/${id}/comment`, { comment }),

  delete: (id: string) =>
    api.delete<{ success: boolean; message: string }>(`/tasks/admin/${id}`),
};

