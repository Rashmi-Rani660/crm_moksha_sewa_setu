import { api, ApiRequestError } from "./api";
import type { PairType, Sourced, TeamPerson, TeamRole } from "./teamMessagesApi";
import { sampleCall, sampleCallPeople, sampleCallStats, sampleCalls, sampleRecordings } from "./teamCallsSample";

/*
 * Moksha Sewa Calls: the in-app audio calls of the two mobile apps (Moksha Sewa for staff, Moksha Sewa Volunteer),
 * read by the admin as a record — who called whom, when, how it ended, how long they talked, and the call recording.
 * Shapes follow the backend model (models/teamCall.model.ts: TeamCall, its statuses and its recording).
 *
 * The admin endpoints below (/admin/team-calls/*) live in the backend's modules/teamCallAdmin. Only if a backend
 * answers 404 (an old deploy without them) do the pages show clearly-marked sample data (source: "sample"). Any other error (500, no network, no permission) is
 * shown as an error, never covered with sample data. Read-only: the admin never places or ends a call from here.
 */

/** The backend's call statuses (TEAM_CALL_STATUSES) */
export type TeamCallStatus =
  | "initiated"
  | "ringing"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "missed"
  | "busy"
  | "unavailable"
  | "timeout"
  | "ended"
  | "failed";

/** The backend's recording statuses (RECORDING_STATUSES) */
export type RecordingStatus = "pending" | "processing" | "ready" | "failed" | "expired";

export interface CallRecording {
  status: RecordingStatus;
  durationSec?: number;
  bytes?: number;
  readyAt?: string;
  /** Deleted by the server after this (TEAM_CALL_RECORDING_KEEP_DAYS) */
  expiresAt?: string;
  error?: string;
}

/** One call, as the admin sees it: both people, the times of each step, the outcome and the recording */
export interface AdminTeamCall {
  /** The call's public id (UUID) */
  id: string;
  caller: TeamPerson;
  receiver: TeamPerson;
  pairType: PairType;
  status: TeamCallStatus;
  initiatedAt: string;
  ringingAt?: string;
  answeredAt?: string;
  /** Audio connected: talk time counts from here */
  connectedAt?: string;
  endedAt?: string;
  /** Talk time (connectedAt → endedAt), seconds */
  durationSec: number;
  /** caller_hangup, receiver_hangup, rejected, no_answer, connection_lost, … */
  endReason?: string;
  /** Who hung up / declined (a person id), when someone did */
  endedById?: string;
  recording?: CallRecording;
  /** The phone each side used, when known */
  callerDevice?: string;
  receiverDevice?: string;
}

/** What a call came to, for the admin: the statuses grouped as the apps show them */
export type CallOutcome = "completed" | "ongoing" | "missed" | "declined" | "cancelled" | "busy" | "unreachable" | "failed";

export interface TeamCallStats {
  totals: {
    calls: number;
    completed: number;
    /** Not answered: missed, timeout, cancelled, busy, unreachable */
    notAnswered: number;
    declined: number;
    failed: number;
    ongoing: number;
    /** Talk time, seconds */
    talkSec: number;
    avgTalkSec: number;
    longestSec: number;
    /** Answered calls out of all finished calls, 0–100 */
    answerRate: number;
    /** Time from the first ring to the answer, seconds */
    avgRingSec: number;
    recordings: number;
    staffVolunteerCalls: number;
    staffActive: number;
    volunteersActive: number;
  };
  daily: { date: string; calls: number; completed: number; notAnswered: number; talkSec: number }[];
  byOutcome: { outcome: CallOutcome; calls: number }[];
  byPair: { pairType: PairType; calls: number; talkSec: number }[];
  hourly: { hour: number; calls: number }[];
  endReasons: { reason: string; calls: number }[];
}

export interface TeamCallPersonStats extends TeamPerson {
  made: number;
  received: number;
  completed: number;
  /** Calls to this person that they did not answer */
  missed: number;
  /** Calls this person declined */
  declined: number;
  talkSec: number;
  avgTalkSec: number;
  lastCallAt?: string;
}

export type CallSort = "latest" | "oldest" | "longest";

export interface CallQuery {
  from?: string;
  to?: string;
  search?: string;
  pairType?: PairType | "all";
  outcome?: CallOutcome | "not_answered" | "all";
  role?: TeamRole | "all";
  /** Calls made or received by this person */
  personId?: string;
  /** With personId: only calls between the two of them */
  peerId?: string;
  /** Only calls with a recording */
  recorded?: boolean;
  sort?: CallSort;
  page?: number;
  limit?: number;
}

export interface CallPage {
  items: AdminTeamCall[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

const toQuery = (q: Record<string, unknown>) => {
  const p = new URLSearchParams();
  Object.entries(q).forEach(([k, v]) => {
    if (v !== undefined && v !== "" && v !== "all" && v !== false) p.set(k, v === true ? "1" : String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
};

/** The live data; sample data only while the backend endpoint does not exist yet (404) */
async function sourced<T>(call: () => Promise<T>, sample: () => T): Promise<Sourced<T>> {
  try {
    return { data: await call(), source: "live" };
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return { data: sample(), source: "sample" };
    throw error;
  }
}

export const teamCallsApi = {
  stats: (q: CallQuery = {}) =>
    sourced(() => api.get<TeamCallStats>(`/admin/team-calls/stats${toQuery({ from: q.from, to: q.to })}`, { forceFresh: true }), () => sampleCallStats(q)),
  /** One page of the call history: searched, filtered and sorted on the server */
  list: (q: CallQuery) =>
    sourced(
      () => api.get<CallPage>(`/admin/team-calls${toQuery({ ...q, page: q.page ?? 1, limit: q.limit ?? 50 })}`, { forceFresh: true }),
      () => sampleCalls(q)
    ),
  /** One call (opened from a link, not on the loaded pages) */
  call: (id: string) =>
    sourced(() => api.get<AdminTeamCall>(`/admin/team-calls/${id}`, { forceFresh: true }), () => sampleCall(id)),
  people: (q: CallQuery = {}) =>
    sourced(() => api.get<TeamCallPersonStats[]>(`/admin/team-calls/people${toQuery({ from: q.from, to: q.to, role: q.role })}`, { forceFresh: true }), () => sampleCallPeople(q)),
  recordings: (q: CallQuery = {}) =>
    sourced(() => api.get<CallPage>(`/admin/team-calls/recordings${toQuery({ ...q, page: q.page ?? 1, limit: q.limit ?? 50 })}`, { forceFresh: true }), () => sampleRecordings(q)),
  /** A short-lived link to play a call's recording (none with sample data) */
  recordingLink: (id: string) =>
    sourced(() => api.get<{ url: string; expiresAt?: string }>(`/admin/team-calls/${id}/recording`, { forceFresh: true }), () => null as { url: string; expiresAt?: string } | null),
};

// ─── Helpers shared by the pages ─────────────────────────────────────────────

export const outcomeOf = (c: Pick<AdminTeamCall, "status" | "durationSec">): CallOutcome => {
  switch (c.status) {
    case "ended":
      return "completed";
    case "initiated":
    case "ringing":
    case "accepted":
      return "ongoing";
    case "rejected":
      return "declined";
    case "cancelled":
      return "cancelled";
    case "busy":
      return "busy";
    case "unavailable":
      return "unreachable";
    case "failed":
      // A call that broke after talking still had a conversation
      return c.durationSec > 0 ? "completed" : "failed";
    default:
      // missed, timeout
      return "missed";
  }
};

/** Not answered by the receiver — the backend's MISSED_FOR_RECEIVER */
export const NOT_ANSWERED: CallOutcome[] = ["missed", "cancelled", "busy", "unreachable"];

export const OUTCOME_LABEL: Record<CallOutcome, string> = {
  completed: "Completed",
  ongoing: "On call",
  missed: "Missed",
  declined: "Declined",
  cancelled: "Cancelled",
  busy: "Busy",
  unreachable: "Unreachable",
  failed: "Failed",
};

export const OUTCOME_HINT: Record<CallOutcome, string> = {
  completed: "Answered and talked",
  ongoing: "Ringing or talking right now",
  missed: "Rang, nobody answered",
  declined: "Receiver declined the call",
  cancelled: "Caller hung up before an answer",
  busy: "Receiver was on another call",
  unreachable: "Receiver's phone could not be reached",
  failed: "Connection broke before talking",
};

export const STATUS_LABEL: Record<TeamCallStatus, string> = {
  initiated: "Calling",
  ringing: "Ringing",
  accepted: "Connected",
  rejected: "Declined",
  cancelled: "Cancelled",
  missed: "Missed",
  busy: "Busy",
  unavailable: "Unavailable",
  timeout: "No answer",
  ended: "Ended",
  failed: "Failed",
};

/** The backend's end reasons, in words */
const END_REASON_LABEL: Record<string, string> = {
  caller_hangup: "Caller hung up",
  receiver_hangup: "Receiver hung up",
  rejected: "Receiver declined",
  no_answer: "No answer",
  caller_cancelled: "Caller cancelled",
  receiver_busy: "Receiver was busy",
  receiver_unreachable: "Receiver unreachable",
  connection_lost: "Connection lost",
  caller_disconnected: "Caller disconnected",
  network: "Network problem",
  ice_failed: "Audio could not connect",
  server_restart: "Server restarted",
  answered_elsewhere: "Answered on another phone",
};

export const endReasonLabel = (r?: string) => (r ? (END_REASON_LABEL[r] ?? r.replace(/_/g, " ").replace(/^\w/, (x) => x.toUpperCase())) : "—");

export const RECORDING_LABEL: Record<RecordingStatus, string> = {
  pending: "Waiting for phones",
  processing: "Being prepared",
  ready: "Ready to play",
  failed: "Not available",
  expired: "Deleted (expired)",
};

/** 75 → "1:15", 3725 → "1:02:05" */
export const clock = (sec?: number) => {
  const s = Math.max(0, Math.round(sec ?? 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/** 45 → "45 sec", 130 → "2 min 10 sec", 7300 → "2 hr 2 min" */
export const talkTime = (sec?: number) => {
  const s = Math.max(0, Math.round(sec ?? 0));
  if (s === 0) return "0 sec";
  if (s < 60) return `${s} sec`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return m ? `${h} hr ${m} min` : `${h} hr`;
  const r = s % 60;
  return r ? `${m} min ${r} sec` : `${m} min`;
};

/** Seconds between two ISO times */
export const secondsBetween = (a?: string, b?: string) => (a && b ? Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 1000) : undefined);

/** Did this person place the call (else they received it) */
export const isCaller = (c: AdminTeamCall, personId: string) => c.caller.id === personId;
