import { api, ApiRequestError } from "./api";
import { sampleConversations, sampleMessages, samplePeople, sampleShares, sampleStats } from "./teamMessagesSample";

/*
 * Volunteer-Staff Messages: the in-app chat of the two mobile apps (Moksha Sewa for staff, Moksha Sewa Volunteer),
 * read by the admin as a record. Shapes follow the backend models (models/teamChat.model.ts: TeamConversation,
 * TeamMessage, DocumentShare).
 *
 * The admin endpoints below (/admin/team-chat/*) live in the backend's modules/teamChatAdmin. Only if a backend
 * without them answers 404 does the page show clearly-marked sample data (source: "sample"). Any other error (500, no
 * network, no permission) is shown as an error, never covered with sample data.
 */

export type TeamRole = "staff" | "volunteer";

export interface TeamPerson {
  id: string;
  name: string;
  role: TeamRole;
  phone?: string;
  designation?: string;
  department?: string;
  avatarUrl?: string;
  online?: boolean;
  lastSeenAt?: string;
}

export type TeamMessageKind = "text" | "image" | "file" | "location";
/** What a message shows as: the backend kind, with "file" told apart by its type */
export type TeamMediaKind = "text" | "photo" | "video" | "voice" | "document" | "location";

export interface TeamFile {
  url: string;
  name: string;
  size?: number;
  mimeType?: string;
}

export interface TeamMessage {
  id: string;
  conversationId: string;
  senderId: string;
  kind: TeamMessageKind;
  text?: string;
  file?: TeamFile;
  location?: { title: string; subtitle: string; url: string };
  deliveredTo: string[];
  readBy: string[];
  /** The sender unshared the file */
  removedAt?: string;
  createdAt: string;
}

/** "staff-volunteer", "staff-staff" or "volunteer-volunteer" */
export type PairType = `${TeamRole}-${TeamRole}`;

export interface TeamConversation {
  id: string;
  participants: [TeamPerson, TeamPerson];
  pairType: PairType;
  lastMessage?: { senderId: string; kind: TeamMessageKind; text?: string; media?: TeamMediaKind };
  lastMessageAt?: string;
  messageCount: number;
  fileCount: number;
  /** Messages the other person has not opened yet */
  unreadCount: number;
  /** Cases the two people share (Case IDs) */
  caseNos?: string[];
  /** The last message has had no reply yet: who has to answer, and since when */
  awaitingReply?: { personId: string; since: string };
  /** Average time to answer a message in this chat (minutes) */
  avgReplyMin?: number;
  createdAt: string;
}

export interface TeamShare {
  id: string;
  sharedBy: TeamPerson;
  sharedWith: TeamPerson;
  /** "chat": sent as a chat attachment; "share": from Shared Documents / My Uploads */
  source: "chat" | "share";
  file: TeamFile & { kind: "document" | "photo" | "video" | "voice"; durationSec?: number; docLabel?: string };
  caseNo?: string;
  conversationId?: string;
  unsharedAt?: string;
  createdAt: string;
}

export interface TeamPersonStats extends TeamPerson {
  conversations: number;
  messagesSent: number;
  filesShared: number;
  voiceMessages: number;
  lastActiveAt?: string;
  /** Average time this person takes to answer (minutes) */
  avgReplyMin?: number;
  /** Answers that took longer than ATTENTION_MIN */
  slowReplies?: number;
}

export interface TeamStats {
  totals: {
    conversations: number;
    messages: number;
    activePeople: number;
    staffActive: number;
    volunteersActive: number;
    files: number;
    photos: number;
    videos: number;
    documents: number;
    voice: number;
    locations: number;
    unread: number;
    staffVolunteerChats: number;
    onlineNow: number;
    /** Average time to answer a message (minutes), over the period */
    avgReplyMin: number;
    /** Chats whose last message waits for an answer for more than 30 minutes */
    awaitingReply: number;
  };
  daily: { date: string; messages: number; conversations: number }[];
  byPair: { pairType: PairType; conversations: number }[];
  /** Busiest hour of the day (0–23) and its share of messages */
  hourly: { hour: number; messages: number }[];
}

export interface TeamQuery {
  from?: string;
  to?: string;
  search?: string;
  pairType?: PairType | "all";
  role?: TeamRole | "all";
  kind?: TeamShare["file"]["kind"] | "all";
}

export type Sourced<T> = { data: T; source: "live" | "sample" };

export type ConversationSort = "latest" | "waiting" | "unread" | "busiest";

/** All Conversations, a page at a time: searched, filtered and sorted on the server */
export interface ConversationPageQuery extends TeamQuery {
  sort?: ConversationSort;
  /** Only chats with unread messages */
  unread?: boolean;
  page?: number;
  limit?: number;
}

export interface ConversationPage {
  items: TeamConversation[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

/** The sample list, paged the way the backend pages the real one */
function samplePage(q: ConversationPageQuery): ConversationPage {
  const limit = q.limit ?? 50;
  const page = q.page ?? 1;
  const all = sampleConversations(q).filter((c) => !q.unread || c.unreadCount > 0);
  const latest = (c: TeamConversation) => c.lastMessageAt ?? "";
  all.sort((x, y) =>
    q.sort === "waiting"
      ? Number(!!y.awaitingReply) - Number(!!x.awaitingReply) || (x.awaitingReply?.since ?? "").localeCompare(y.awaitingReply?.since ?? "")
      : q.sort === "unread"
        ? y.unreadCount - x.unreadCount || latest(y).localeCompare(latest(x))
        : q.sort === "busiest"
          ? y.messageCount - x.messageCount
          : latest(y).localeCompare(latest(x))
  );
  const start = (page - 1) * limit;
  return { items: all.slice(start, start + limit), total: all.length, page, limit, hasMore: start + limit < all.length };
}

const toQuery = (q: TeamQuery) => {
  const p = new URLSearchParams();
  Object.entries(q).forEach(([k, v]) => {
    if (v !== undefined && v !== "" && v !== "all") p.set(k, String(v));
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

export const teamMessagesApi = {
  stats: (q: TeamQuery = {}) => sourced(() => api.get<TeamStats>(`/admin/team-chat/stats${toQuery(q)}`, { forceFresh: true }), () => sampleStats(q)),
  conversations: (q: TeamQuery = {}) =>
    sourced(
      () => api.get<TeamConversation[]>(`/admin/team-chat/conversations${toQuery(q)}`, { forceFresh: true }),
      () => sampleConversations(q)
    ),
  /** One page of All Conversations */
  conversationsPage: (q: ConversationPageQuery) =>
    sourced(
      () =>
        api.get<ConversationPage>(
          `/admin/team-chat/conversations${toQuery({ ...q, unread: q.unread ? "1" : undefined, page: String(q.page ?? 1), limit: String(q.limit ?? 50) } as TeamQuery)}`,
          { forceFresh: true }
        ),
      () => samplePage(q)
    ),
  /** One chat as a list row (opened from a link, not on the loaded pages) */
  conversationRow: (id: string, q: TeamQuery = {}) =>
    sourced(
      () => api.get<TeamConversation>(`/admin/team-chat/conversations/${id}/row${toQuery({ from: q.from, to: q.to })}`, { forceFresh: true }),
      () => sampleConversations({}).find((c) => c.id === id) ?? null
    ),
  messages: (conversationId: string) =>
    sourced(
      () => api.get<TeamMessage[]>(`/admin/team-chat/conversations/${conversationId}/messages`, { forceFresh: true }),
      () => sampleMessages(conversationId)
    ),
  shares: (q: TeamQuery = {}) =>
    sourced(() => api.get<TeamShare[]>(`/admin/team-chat/shares${toQuery(q)}`, { forceFresh: true }), () => sampleShares(q)),
  people: (q: TeamQuery = {}) =>
    sourced(() => api.get<TeamPersonStats[]>(`/admin/team-chat/people${toQuery(q)}`, { forceFresh: true }), () => samplePeople(q)),
};

// ─── Helpers shared by the pages ─────────────────────────────────────────────

const VOICE_NAME = /^voice-\d+s-\d+\.m4a$/i;

/** What a message (or file) is shown as: a voice note, video, photo, document… */
export function mediaKind(m: { kind: TeamMessageKind; file?: TeamFile }): TeamMediaKind {
  if (m.kind === "text") return "text";
  if (m.kind === "location") return "location";
  if (m.kind === "image") return "photo";
  const type = m.file?.mimeType || "";
  const name = m.file?.name || "";
  if (type.startsWith("audio/") || VOICE_NAME.test(name) || /\.(m4a|aac|mp3|ogg|opus|wav)$/i.test(name)) return "voice";
  if (type.startsWith("video/") || /\.(mp4|mov|3gp|webm|mkv)$/i.test(name)) return "video";
  if (type.startsWith("image/")) return "photo";
  return "document";
}

/** "voice-12s-1733…m4a" → 12 */
export const voiceSeconds = (name?: string) => Number(/voice-(\d+)s/i.exec(name || "")?.[1] || 0);

export const PAIR_LABEL: Record<PairType, string> = {
  "staff-volunteer": "Staff ↔ Volunteer",
  "volunteer-staff": "Staff ↔ Volunteer",
  "staff-staff": "Staff ↔ Staff",
  "volunteer-volunteer": "Volunteer ↔ Volunteer",
};

/** Staff first, so a pair always reads the same way */
export const pairOf = (a: TeamRole, b: TeamRole): PairType => (a === b ? `${a}-${b}` : "staff-volunteer");

/** 45 → "45 min", 130 → "2 hr 10 min", 3000 → "2 days" */
export const duration = (min?: number) => {
  if (min === undefined || !Number.isFinite(min)) return "—";
  if (min < 1) return "< 1 min";
  if (min < 60) return `${Math.round(min)} min`;
  if (min < 24 * 60) {
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return m ? `${h} hr ${m} min` : `${h} hr`;
  }
  const d = Math.round(min / (24 * 60));
  return `${d} day${d === 1 ? "" : "s"}`;
};

/** Minutes since an ISO time */
export const minutesSince = (iso?: string) => (iso ? (Date.now() - new Date(iso).getTime()) / 60_000 : 0);

/** Waiting longer than this for an answer: "Needs attention" */
export const ATTENTION_MIN = 30;

export const fileSize = (bytes?: number) =>
  !bytes ? "" : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/** File names arrive URL-encoded at times ("%E0%A4…pdf") */
export const readableName = (name?: string) => {
  if (!name) return "";
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
};

export const MEDIA_LABEL: Record<TeamMediaKind, string> = {
  text: "Text",
  photo: "Photo",
  video: "Video",
  voice: "Voice message",
  document: "Document",
  location: "Location",
};

/** "You: …" style preview of the last message, for lists */
export function previewOf(m?: TeamConversation["lastMessage"] & { file?: TeamFile }): string {
  if (!m) return "No messages yet";
  const media = m.media ?? mediaKind(m);
  if (media === "text") return readableName(m.text) || "";
  if (media === "voice") return "🎤 Voice message";
  if (media === "photo") return "📷 Photo";
  if (media === "video") return "🎬 Video";
  if (media === "location") return "📍 Location";
  return `📄 ${readableName(m.text) || "Document"}`;
}
