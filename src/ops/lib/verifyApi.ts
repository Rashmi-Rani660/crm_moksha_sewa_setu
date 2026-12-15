import { api } from "./api";
import type { CaseManager } from "./managersApi";

/** The request verifier's desk: /crm/ops/verify (see the backend's ops/verify.ts). */
export type CallOutcome = "TALKED" | "NO_ANSWER" | "BUSY" | "SWITCHED_OFF" | "WRONG_NUMBER";
export type RejectCode = "FAKE" | "DUPLICATE" | "NOT_REACHABLE" | "OUT_OF_AREA" | "NOT_NEEDED" | "OTHER";
export type Priority = "LOW" | "NORMAL" | "HIGH" | "CRITICAL";

export const CALL_OUTCOME_LABEL: Record<CallOutcome, string> = {
  TALKED: "Talked to the family",
  NO_ANSWER: "No answer",
  BUSY: "Busy / call cut",
  SWITCHED_OFF: "Switched off / not reachable",
  WRONG_NUMBER: "Wrong number",
};

export const REJECT_LABEL: Record<RejectCode, string> = {
  FAKE: "Fake / details could not be confirmed",
  DUPLICATE: "Duplicate of another request",
  NOT_REACHABLE: "Family not reachable after several calls",
  OUT_OF_AREA: "Outside our service area",
  NOT_NEEDED: "Family says help is no longer needed",
  OTHER: "Other (write the reason)",
};

export interface VerifyRow {
  _id: string;
  requestNo: string;
  type: string;
  source: string;
  priority: Priority;
  status: "SUBMITTED" | "CONVERTED" | "REJECTED";
  requesterName?: string;
  requesterPhone?: string;
  deceasedName?: string;
  city?: string;
  area?: string;
  createdAt: string;
  duplicateNote?: string;
  verifierName?: string;
  verifierId?: string;
  pickedAt?: string;
  attempts: number;
  lastOutcome?: CallOutcome;
  nextCallAt?: string;
  verifiedAt?: string;
  rejectedAt?: string;
  caseManagerName?: string;
}

export interface VerifyInbox {
  unpicked: VerifyRow[];
  recentPickups: { _id: string; requestNo: string; verifierName?: string }[];
  mine: number;
  /** A Super Admin following the queue (alert only, no pick up). */
  watching?: boolean;
  /** For a Super Admin: how many verifiers exist (0 = nobody can pick requests up). */
  verifiers?: number;
  serverTime: string;
}

export interface VerifyDetail {
  _id: string;
  requestNo: string;
  type: string;
  source: string;
  status: "SUBMITTED" | "CONVERTED" | "REJECTED";
  priority?: Priority;
  createdAt: string;
  requester: { name: string; phone: string; altPhone?: string; email?: string; relation: string };
  deceased: { name: string; age?: number; gender?: string; dateOfDeath?: string };
  location: { address: string; area?: string; city: string; state: string; pincode: string };
  notes?: string;
  teamNote?: string;
  assistanceTypes?: string[];
  isUnclaimed?: boolean;
  duplicateNote?: string;
  verification?: {
    verifierId?: string;
    verifierName?: string;
    pickedAt?: string;
    attempts: { at: string; outcome: CallOutcome; note?: string; byName?: string }[];
    nextCallAt?: string;
    note?: string;
    verifiedAt?: string;
    caseManagerName?: string;
    rejectCode?: RejectCode;
    rejectReason?: string;
    rejectedAt?: string;
    familyNotified?: boolean;
  };
  case: { _id: string; caseId: string; status: string } | null;
}

export interface Checklist {
  familyContacted: boolean;
  deathConfirmed: boolean;
  notDuplicate: boolean;
  needUnderstood: boolean;
}

const fresh = { forceFresh: true } as const;

export const verifyApi = {
  inbox: () => api.get<VerifyInbox>("/verify/inbox", fresh),
  list: (tab: "new" | "mine" | "done") => api.get<VerifyRow[]>(`/verify/requests?tab=${tab}`, fresh),
  get: (id: string) => api.get<VerifyDetail>(`/verify/requests/${id}`, fresh),
  managers: () => api.get<CaseManager[]>("/verify/managers", fresh),
  pickup: (id: string) => api.post<VerifyRow | { mine: true }>(`/verify/requests/${id}/pickup`),
  release: (id: string) => api.post<{ released: true }>(`/verify/requests/${id}/release`),
  attempt: (id: string, body: { outcome: CallOutcome; note?: string; nextCallAt?: string }) =>
    api.post<VerifyRow>(`/verify/requests/${id}/attempt`, body),
  convert: (id: string, body: { checklist: Checklist; note: string; priority: Priority; caseManagerId: string }) =>
    api.post<{ case: { _id: string; caseId: string }; caseManager: string | null; problems: string[] }>(`/verify/requests/${id}/convert`, body),
  reject: (id: string, body: { code: RejectCode; reason?: string; notifyFamily: boolean }) =>
    api.post<{ familyNotified: boolean }>(`/verify/requests/${id}/reject`, body),
};
