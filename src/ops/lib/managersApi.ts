import { api } from "./api";

/** The signed-in CRM user, as the operations screens need it. */
export interface OpsMe {
  crmUserId: string;
  name: string;
  accessLevel: "USER" | "ADMIN" | "SUPER_ADMIN";
  /** A case manager sees only the cases given to them. */
  isCaseManager: boolean;
  /** A request verifier works only on the Verification Desk. */
  isVerifier?: boolean;
  /** The staff account behind the CRM login (what cases store as their manager). */
  cmsUserId: string | null;
  /** May give a case to a manager (CRM office). */
  canAssignCases: boolean;
  /** May make a staff member a case manager (Super Admin). */
  canMakeManagers: boolean;
}

export interface CaseManager {
  crmUserId: string;
  crmId: string;
  name: string;
  mobile: string;
  email?: string;
  status: "DRAFT" | "PENDING_APPROVAL" | "ACTIVE" | "SUSPENDED" | "EXITED";
  cmsUserId: string | null;
  openCases: number;
  totalCases: number;
}

/** A case given to the signed-in case manager in the last few days (their popup). */
export interface ManagerInboxCase {
  _id: string;
  caseId: string;
  priority: "CRITICAL" | "HIGH" | "NORMAL" | "LOW";
  status: string;
  assignedAt: string;
  assignedBy: string | null;
  requestNo?: string;
  requesterName?: string;
  deceasedName?: string;
  city?: string;
  area?: string;
}

export const managersApi = {
  me: () => api.get<OpsMe>("/managers/me"),
  inbox: () => api.get<{ cases: ManagerInboxCase[] }>("/managers/inbox", { forceFresh: true }),
  list: () => api.get<CaseManager[]>("/managers"),
};
