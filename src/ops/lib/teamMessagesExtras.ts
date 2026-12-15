import { api, ApiRequestError } from "./api";
import type { Sourced, TeamConversation, TeamMessage, TeamPerson, TeamRole } from "./teamMessagesApi";
import { sampleConversations, sampleMessages, samplePeople } from "./teamMessagesSample";

/*
 * Volunteer-Staff Messages, the features beyond reading the chats: voice-message text, flagged (abusive) messages, AI
 * summaries, announcements from the admin, the admin audit log, file retention and the monthly report, plus live
 * events. Each call uses its /admin/team-chat/* endpoint (backend: modules/teamChatAdmin); only if a backend without it
 * answers 404 do the pages show the SAMPLE data below, marked as such.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

async function sourced<T>(call: () => Promise<T>, sample: () => T): Promise<Sourced<T>> {
  try {
    return { data: await call(), source: "live" };
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return { data: sample(), source: "sample" };
    throw error;
  }
}

// ─── 4 · Voice messages as text ─────────────────────────────────────────────

export interface VoiceTranscript {
  messageId: string;
  text: string;
  /** "hi" Hindi, "en" English, "hinglish" both */
  lang: "hi" | "en" | "hinglish";
  /** 0–1: how sure the speech-to-text was */
  confidence: number;
}

const SAMPLE_TRANSCRIPTS = [
  { text: "Sanjay ji, family ko bata dena ki pandit ji saade gyarah baje tak pahunch jaayenge. Samagri check kar lena ek baar.", lang: "hinglish" as const },
  { text: "Sir total chhe log hain, saath mein do bachche bhi hain. Van mein jagah ho jaayegi na?", lang: "hinglish" as const },
  { text: "Ji, stream chal raha hai. Family wale video pe jude hue hain.", lang: "hi" as const },
  { text: "Kal subah ki shift main kar lungi, bas address ek baar bhej dijiye.", lang: "hi" as const },
];

const transcriptFor = (m: TeamMessage, i: number): VoiceTranscript => ({
  messageId: m.id,
  ...SAMPLE_TRANSCRIPTS[i % SAMPLE_TRANSCRIPTS.length],
  confidence: 0.86 + ((i * 7) % 12) / 100,
});

// ─── 5 · Flagged messages ───────────────────────────────────────────────────

export type FlagReason = "abusive" | "harassment" | "off-topic" | "personal-data";
export type FlagStatus = "open" | "reviewed" | "dismissed";

export interface FlaggedMessage {
  id: string;
  message: TeamMessage;
  conversation: TeamConversation;
  reason: FlagReason;
  /** Words or phrases that set the flag off (shown masked) */
  matched: string[];
  severity: "high" | "medium" | "low";
  status: FlagStatus;
  reviewedBy?: string;
  note?: string;
  flaggedAt: string;
}

export const FLAG_LABEL: Record<FlagReason, string> = {
  abusive: "Abusive language",
  harassment: "Harassment / rude",
  "off-topic": "Off-topic / spam",
  "personal-data": "Personal data shared",
};

// ─── 6 · AI summary of a chat ───────────────────────────────────────────────

export interface ChatSummary {
  conversationId: string;
  /** Two or three lines */
  text: string;
  points: { label: string; value: string }[];
  /** Things still to be done, from the chat */
  pending: string[];
  updatedAt: string;
}

const SAMPLE_SUMMARIES: Omit<ChatSummary, "conversationId" | "updatedAt">[] = [
  {
    text: "Family reached Harish Chandra Ghat; Sanjay was asked to be there by 11:30 and confirmed on reaching that the samagri is ready.",
    points: [
      { label: "Place", value: "Harish Chandra Ghat" },
      { label: "Time", value: "11:30 AM" },
      { label: "Status", value: "Volunteer on site" },
    ],
    pending: ["Share photos of the ceremony with the family"],
  },
  {
    text: "Pooja sent the death certificate and the son's Aadhaar (front and back) for MS/26-27/12/004. Neha confirmed the case documents are complete.",
    points: [
      { label: "Case", value: "MS/26-27/12/004" },
      { label: "Documents", value: "Death certificate, Aadhaar ×2" },
      { label: "Status", value: "Complete" },
    ],
    pending: [],
  },
  {
    text: "Vehicle to Haridwar leaves at 5 AM tomorrow for 6 family members and the pandit ji. A Tempo Traveller is being booked; Manish will receive them at Har Ki Pauri.",
    points: [
      { label: "Leaves", value: "5:00 AM tomorrow" },
      { label: "People", value: "6 + pandit ji" },
      { label: "Vehicle", value: "Tempo Traveller" },
    ],
    pending: ["Confirm the booking with the driver", "Share the driver's number with Manish"],
  },
];

const genericSummary = (c: TeamConversation): Omit<ChatSummary, "conversationId" | "updatedAt"> => ({
  text: `${c.participants[0].name} and ${c.participants[1].name} exchanged ${c.messageCount} messages${c.fileCount ? ` and ${c.fileCount} files` : ""}${
    c.caseNos?.[0] ? ` about case ${c.caseNos[0]}` : ""
  }.`,
  points: [
    { label: "Messages", value: String(c.messageCount) },
    { label: "Files", value: String(c.fileCount) },
    ...(c.caseNos?.[0] ? [{ label: "Case", value: c.caseNos[0] }] : []),
  ],
  pending: c.awaitingReply ? ["Waiting for a reply"] : [],
});

// ─── 7 · Announcements ──────────────────────────────────────────────────────

export type AudienceKind = "everyone" | "staff" | "volunteers" | "case" | "people";

export interface Audience {
  kind: AudienceKind;
  caseNo?: string;
  personIds?: string[];
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: Audience;
  file?: { name: string; size?: number; mimeType?: string };
  /** Also send as a push notification on the phones */
  push: boolean;
  priority: AnnouncementPriority;
  /** "scheduled": goes out at scheduledAt; "sent": delivered */
  status: "sent" | "scheduled";
  scheduledAt?: string;
  sentBy: string;
  /** When it went (or will go) out */
  sentAt: string;
  recipients: number;
  delivered: number;
  read: number;
  /** People who have not read it yet */
  unread?: { id: string; name: string; role: TeamRole }[];
  /** Last time the unread people were reminded */
  remindedAt?: string;
}

export type AnnouncementPriority = "normal" | "important" | "urgent";

export interface NewAnnouncement {
  title: string;
  body: string;
  audience: Audience;
  push: boolean;
  priority: AnnouncementPriority;
  /** Send later (ISO); empty sends now */
  scheduledAt?: string;
  file?: File | null;
}

// ─── 10 · Audit log ─────────────────────────────────────────────────────────

export type AuditAction = "viewed_chat" | "exported_chat" | "opened_file" | "downloaded_report" | "sent_announcement" | "changed_retention" | "reviewed_flag";

export interface AuditEntry {
  id: string;
  admin: { name: string; role: string };
  action: AuditAction;
  /** What was looked at or changed, e.g. "Rohit Verma ↔ Sanjay Kumar" */
  target: string;
  link?: string;
  ip: string;
  device: string;
  at: string;
}

export const AUDIT_LABEL: Record<AuditAction, string> = {
  viewed_chat: "Viewed a chat",
  exported_chat: "Exported a chat",
  opened_file: "Opened a file",
  downloaded_report: "Downloaded a report",
  sent_announcement: "Sent an announcement",
  changed_retention: "Changed file retention",
  reviewed_flag: "Reviewed a flagged message",
};

// ─── 11 · File retention ────────────────────────────────────────────────────

export interface RetentionPolicy {
  enabled: boolean;
  photoDays: number;
  videoDays: number;
  voiceDays: number;
  documentDays: number;
  /** Files the sender unshared: removed this many days later */
  unsharedDays: number;
  /** Never delete files that belong to an open case */
  keepOpenCases: boolean;
  /** Text messages are always kept */
  keepText: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface StorageUsage {
  totalBytes: number;
  byKind: { kind: "photo" | "video" | "voice" | "document"; files: number; bytes: number }[];
  /** Files the current policy would remove at the next run */
  dueForRemoval: { files: number; bytes: number };
  nextRunAt: string;
  lastRun?: { at: string; removedFiles: number; freedBytes: number };
}

// ─── 9 · Monthly report ─────────────────────────────────────────────────────

export interface MonthlyReport {
  month: string; // yyyy-mm
  totals: { conversations: number; messages: number; files: number; voice: number; activeStaff: number; activeVolunteers: number; avgReplyMin: number; flagged: number };
  weekly: { week: string; messages: number; files: number }[];
  people: { id: string; name: string; role: TeamRole; messages: number; files: number; avgReplyMin?: number }[];
  cases: { caseNo: string; conversations: number; messages: number; files: number }[];
}

// ─── 1 · Live events ────────────────────────────────────────────────────────

export type LiveEvent =
  | { type: "message"; conversationId: string; from: TeamPerson; to: TeamPerson; preview: string; at: string }
  | { type: "read"; conversationId: string; by: TeamPerson; at: string }
  | { type: "presence"; person: TeamPerson; online: boolean; at: string };

// ─── Sample store (kept for the page's life so actions show up) ─────────────

let store: {
  flags: FlaggedMessage[];
  announcements: Announcement[];
  audit: AuditEntry[];
  retention: RetentionPolicy;
} | null = null;

/** The last `n` people of an audience, as the ones who have not read yet (sample) */
const unreadOf = (kind: "everyone" | "staff" | "volunteers", n: number) =>
  samplePeople({})
    .filter((p) => kind === "everyone" || p.role === (kind === "staff" ? "staff" : "volunteer"))
    .slice(-n)
    .map((p) => ({ id: p.id, name: p.name, role: p.role }));

function sampleStore() {
  if (store) return store;
  const now = Date.now();
  const convs = sampleConversations({});
  const conv = (i: number) => convs[i % convs.length];
  const msgOf = (c: TeamConversation, text: string, senderIdx: 0 | 1, agoMin: number): TeamMessage => ({
    id: `${c.id}-flag-${agoMin}`,
    conversationId: c.id,
    senderId: c.participants[senderIdx].id,
    kind: "text",
    text,
    deliveredTo: [c.participants[0].id, c.participants[1].id],
    readBy: [c.participants[0].id, c.participants[1].id],
    createdAt: new Date(now - agoMin * MIN).toISOString(),
  });
  const flags: FlaggedMessage[] = [
    { reason: "abusive", text: "Ye kya bakwas hai, ***** kaam theek se karo", matched: ["*****"], severity: "high", status: "open", ago: 95, c: 7, s: 1 },
    { reason: "harassment", text: "Phone kyun nahi utha rahe, bar bar bolna padta hai tumko", matched: ["bar bar bolna padta hai"], severity: "medium", status: "open", ago: 300, c: 2, s: 0 },
    { reason: "personal-data", text: "Family ka Aadhaar number 4521 8890 1123 hai, note kar lo", matched: ["4521 8890 1123"], severity: "medium", status: "reviewed", ago: 1600, c: 1, s: 1 },
    { reason: "off-topic", text: "Bhai cricket score kya hua? 😂", matched: ["cricket score"], severity: "low", status: "dismissed", ago: 4200, c: 10, s: 0 },
  ].map((f, i) => {
    const c = conv(f.c);
    return {
      id: `sample-flag-${i + 1}`,
      message: msgOf(c, f.text, f.s as 0 | 1, f.ago),
      conversation: c,
      reason: f.reason as FlagReason,
      matched: f.matched,
      severity: f.severity as FlaggedMessage["severity"],
      status: f.status as FlagStatus,
      reviewedBy: f.status === "open" ? undefined : "Admin",
      note: f.status === "dismissed" ? "Harmless banter" : f.status === "reviewed" ? "Asked to share IDs only in the case documents" : undefined,
      flaggedAt: new Date(now - f.ago * MIN).toISOString(),
    };
  });

  const announcements: Announcement[] = [
    {
      id: "sample-ann-1",
      title: "Winter timings from 1 December",
      body: "All ghat duties start at 7:30 AM instead of 6:30 AM till 28 February. Please plan your travel accordingly.",
      audience: { kind: "everyone" },
      push: true,
      priority: "important",
      status: "sent",
      sentBy: "Admin",
      sentAt: new Date(now - 3 * DAY).toISOString(),
      recipients: 11,
      delivered: 11,
      read: 9,
      unread: unreadOf("everyone", 2),
    },
    {
      id: "sample-ann-2",
      title: "Volunteer handbook 2026",
      body: "Please read the updated handbook — new sections on documentation and family support.",
      audience: { kind: "volunteers" },
      file: { name: "Volunteer Handbook 2026.pdf", size: 1_900_000, mimeType: "application/pdf" },
      push: true,
      priority: "normal",
      status: "sent",
      sentBy: "Admin",
      sentAt: new Date(now - 6 * DAY).toISOString(),
      recipients: 6,
      delivered: 6,
      read: 4,
      unread: unreadOf("volunteers", 2),
      remindedAt: new Date(now - 2 * DAY).toISOString(),
    },
    {
      id: "sample-ann-3",
      title: "Case MS/26-27/12/002 — Haridwar trip",
      body: "Vehicle leaves at 5 AM. Manish will receive the family at Har Ki Pauri. Driver: Ramesh bhai.",
      audience: { kind: "case", caseNo: "MS/26-27/12/002" },
      push: true,
      priority: "urgent",
      status: "sent",
      sentBy: "Admin",
      sentAt: new Date(now - 1 * DAY - 4 * HOUR).toISOString(),
      recipients: 3,
      delivered: 3,
      read: 3,
      unread: [],
    },
    {
      id: "sample-ann-4",
      title: "Monthly team meeting — Sunday 10 AM",
      body: "All staff please join the monthly review at the Ashram office. Volunteers coordinators are welcome too.",
      audience: { kind: "staff" },
      push: true,
      priority: "normal",
      status: "scheduled",
      scheduledAt: new Date(now + 2 * DAY).toISOString(),
      sentBy: "Admin",
      sentAt: new Date(now + 2 * DAY).toISOString(),
      recipients: 5,
      delivered: 0,
      read: 0,
    },
  ];

  const admins = [
    { name: "Admin", role: "Super Admin" },
    { name: "Operations Head", role: "Admin" },
    { name: "Records Manager", role: "Admin" },
  ];
  const targets = convs.slice(0, 6).map((c) => ({ text: `${c.participants[0].name} ↔ ${c.participants[1].name}`, link: `/team-messages/conversations?id=${c.id}` }));
  const actions: AuditAction[] = ["viewed_chat", "opened_file", "viewed_chat", "exported_chat", "downloaded_report", "viewed_chat", "reviewed_flag", "sent_announcement", "changed_retention", "viewed_chat"];
  const audit: AuditEntry[] = actions.map((action, i) => ({
    id: `sample-audit-${i + 1}`,
    admin: admins[i % admins.length],
    action,
    target:
      action === "opened_file"
        ? "Death Certificate - MS-26-27-12-004.pdf"
        : action === "downloaded_report"
          ? "Monthly report — November 2026"
          : action === "sent_announcement"
            ? "Winter timings from 1 December"
            : action === "changed_retention"
              ? "Videos kept 90 → 60 days"
              : action === "reviewed_flag"
                ? "Flag: personal data shared"
                : targets[i % targets.length].text,
    link: action === "viewed_chat" || action === "exported_chat" ? targets[i % targets.length].link : undefined,
    ip: `103.21.${40 + i}.${(i * 37) % 250}`,
    device: i % 3 === 0 ? "Chrome · macOS" : i % 3 === 1 ? "Chrome · Windows" : "Safari · iPhone",
    at: new Date(now - (i * 3 + 1) * HOUR - i * 11 * MIN).toISOString(),
  }));

  store = {
    flags,
    announcements,
    audit,
    retention: {
      enabled: true,
      photoDays: 180,
      videoDays: 60,
      voiceDays: 90,
      documentDays: 365,
      unsharedDays: 7,
      keepOpenCases: true,
      keepText: true,
      updatedAt: new Date(now - 9 * DAY).toISOString(),
      updatedBy: "Admin",
    },
  };
  return store;
}

const sampleAudience = (a: Audience) => {
  const people = samplePeople({});
  if (a.kind === "everyone") return people.length;
  if (a.kind === "staff") return people.filter((p) => p.role === "staff").length;
  if (a.kind === "volunteers") return people.filter((p) => p.role === "volunteer").length;
  if (a.kind === "people") return a.personIds?.length ?? 0;
  return 3;
};

function sampleReport(month: string): MonthlyReport {
  const [y, m] = month.split("-").map(Number);
  const seed = (y * 12 + m) % 7;
  const people = samplePeople({}).map((p, i) => ({
    id: p.id,
    name: p.name,
    role: p.role,
    messages: 40 + ((i * 53 + seed * 17) % 160),
    files: 4 + ((i * 29 + seed * 5) % 30),
    avgReplyMin: 3 + ((i * 13 + seed * 7) % 45),
  }));
  const messages = people.reduce((s, p) => s + p.messages, 0);
  const files = people.reduce((s, p) => s + p.files, 0);
  return {
    month,
    totals: {
      conversations: 38 + seed * 3,
      messages,
      files,
      voice: Math.round(files * 0.3),
      activeStaff: 5,
      activeVolunteers: 6,
      avgReplyMin: people.reduce((s, p) => s + (p.avgReplyMin ?? 0), 0) / people.length,
      flagged: 2 + (seed % 3),
    },
    weekly: ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"].map((week, i) => ({
      week,
      messages: Math.round(messages * [0.18, 0.24, 0.22, 0.26, 0.1][i]),
      files: Math.round(files * [0.2, 0.22, 0.25, 0.23, 0.1][i]),
    })),
    people: people.sort((a, b) => b.messages - a.messages),
    cases: ["MS/26-27/12/001", "MS/26-27/12/002", "MS/26-27/12/003", "MS/26-27/12/004", "MS/26-27/11/019", "MS/26-27/11/021"].map((caseNo, i) => ({
      caseNo,
      conversations: 2 + ((i + seed) % 4),
      messages: 30 + ((i * 41 + seed * 9) % 90),
      files: 3 + ((i * 7 + seed) % 15),
    })),
  };
}

// ─── API ────────────────────────────────────────────────────────────────────

export const teamExtrasApi = {
  transcripts: (conversationId: string) =>
    sourced(
      () => api.get<VoiceTranscript[]>(`/admin/team-chat/conversations/${conversationId}/transcripts`, { forceFresh: true }),
      () =>
        sampleMessages(conversationId)
          .filter((m) => m.file?.mimeType?.startsWith("audio/"))
          .map((m, i) => transcriptFor(m, i + conversationId.length))
    ),

  summary: (conversationId: string) =>
    sourced(
      () => api.get<ChatSummary>(`/admin/team-chat/conversations/${conversationId}/summary`, { forceFresh: true }),
      () => {
        const c = sampleConversations({}).find((x) => x.id === conversationId);
        const i = Number(conversationId.replace(/\D/g, "")) - 1;
        const base = SAMPLE_SUMMARIES[i] ?? (c ? genericSummary(c) : { text: "", points: [], pending: [] });
        return { conversationId, updatedAt: c?.lastMessageAt ?? new Date().toISOString(), ...base };
      }
    ),

  flags: () => sourced(() => api.get<FlaggedMessage[]>("/admin/team-chat/flags", { forceFresh: true }), () => [...sampleStore().flags]),
  /** Flags of one chat (shown on its messages) */
  flagsOf: (conversationId: string) =>
    sourced(
      () => api.get<FlaggedMessage[]>(`/admin/team-chat/flags?conversationId=${conversationId}`, { forceFresh: true }),
      () => sampleStore().flags.filter((f) => f.conversation.id === conversationId)
    ),
  reviewFlag: (id: string, status: FlagStatus, note?: string) =>
    sourced(
      () => api.patch<FlaggedMessage>(`/admin/team-chat/flags/${id}`, { status, note }),
      () => {
        const f = sampleStore().flags.find((x) => x.id === id)!;
        Object.assign(f, { status, note, reviewedBy: "You" });
        logSample("reviewed_flag", `Flag: ${FLAG_LABEL[f.reason].toLowerCase()}`);
        return { ...f };
      }
    ),

  announcements: () =>
    sourced(
      () => api.get<Announcement[]>("/admin/team-chat/announcements", { forceFresh: true }),
      () => [...sampleStore().announcements].sort((a, b) => b.sentAt.localeCompare(a.sentAt))
    ),
  /** How many people an audience reaches */
  audienceSize: (a: Audience) =>
    sourced(() => api.post<{ count: number }>("/admin/team-chat/announcements/audience", a).then((r) => r.count), () => sampleAudience(a)),
  sendAnnouncement: (a: NewAnnouncement) =>
    sourced(
      () => {
        const form = new FormData();
        form.append("title", a.title);
        form.append("body", a.body);
        form.append("audience", JSON.stringify(a.audience));
        form.append("push", String(a.push));
        form.append("priority", a.priority);
        if (a.scheduledAt) form.append("scheduledAt", a.scheduledAt);
        if (a.file) form.append("file", a.file);
        return api.postForm<Announcement>("/admin/team-chat/announcements", form);
      },
      () => {
        const recipients = sampleAudience(a.audience);
        const item: Announcement = {
          id: `sample-ann-${Date.now()}`,
          title: a.title,
          body: a.body,
          audience: a.audience,
          file: a.file ? { name: a.file.name, size: a.file.size, mimeType: a.file.type } : undefined,
          push: a.push,
          priority: a.priority,
          status: a.scheduledAt ? "scheduled" : "sent",
          scheduledAt: a.scheduledAt,
          sentBy: "You",
          sentAt: a.scheduledAt ?? new Date().toISOString(),
          recipients,
          delivered: a.scheduledAt ? 0 : recipients,
          read: 0,
          unread: a.scheduledAt ? undefined : samplePeople({}).slice(0, recipients).map((p) => ({ id: p.id, name: p.name, role: p.role })),
        };
        sampleStore().announcements.unshift(item);
        logSample("sent_announcement", a.title);
        return item;
      }
    ),

  /** Sends the announcement again, only to those who have not read it */
  remindUnread: (id: string) =>
    sourced(
      () => api.post<Announcement>(`/admin/team-chat/announcements/${id}/remind`, {}),
      () => {
        const a = sampleStore().announcements.find((x) => x.id === id)!;
        a.remindedAt = new Date().toISOString();
        return { ...a };
      }
    ),
  /** Cancels a scheduled announcement before it goes out */
  cancelAnnouncement: (id: string) =>
    sourced(
      () => api.delete<{ ok: boolean }>(`/admin/team-chat/announcements/${id}`).then(() => id),
      () => {
        const s = sampleStore();
        s.announcements = s.announcements.filter((x) => x.id !== id);
        return id;
      }
    ),

  audit: () => sourced(() => api.get<AuditEntry[]>("/admin/team-chat/audit", { forceFresh: true }), () => [...sampleStore().audit].sort((a, b) => b.at.localeCompare(a.at))),
  /** Records that the admin opened a chat / file / export (the backend logs it with the admin, IP and device) */
  logAccess: (action: AuditAction, target: string, link?: string) => {
    // The same record twice within 3 s (a page drawn twice) is written once
    const key = `${action}|${target}`;
    if (lastLog.key === key && Date.now() - lastLog.at < 3000) return Promise.resolve();
    lastLog = { key, at: Date.now() };
    return api.post("/admin/team-chat/audit", { action, target, link }).catch((error) => {
      if (error instanceof ApiRequestError && error.status === 404) logSample(action, target, link);
    });
  },

  retention: () =>
    sourced(
      () => api.get<{ policy: RetentionPolicy; usage: StorageUsage }>("/admin/team-chat/retention", { forceFresh: true }),
      () => ({ policy: { ...sampleStore().retention }, usage: sampleUsage(sampleStore().retention) })
    ),
  saveRetention: (policy: RetentionPolicy) =>
    sourced(
      () => api.put<{ policy: RetentionPolicy; usage: StorageUsage }>("/admin/team-chat/retention", policy),
      () => {
        const s = sampleStore();
        s.retention = { ...policy, updatedAt: new Date().toISOString(), updatedBy: "You" };
        logSample("changed_retention", "File retention policy updated");
        return { policy: { ...s.retention }, usage: sampleUsage(s.retention) };
      }
    ),

  report: (month: string) => sourced(() => api.get<MonthlyReport>(`/admin/team-chat/reports/monthly?month=${month}`, { forceFresh: true }), () => sampleReport(month)),
};

let lastLog = { key: "", at: 0 };

function logSample(action: AuditAction, target: string, link?: string) {
  sampleStore().audit.unshift({
    id: `sample-audit-${Date.now()}`,
    admin: { name: "You", role: "Admin" },
    action,
    target,
    link,
    ip: "This device",
    device: typeof navigator === "undefined" ? "" : /iPhone|Android/i.test(navigator.userAgent) ? "Phone" : "This browser",
    at: new Date().toISOString(),
  });
}

/** Storage the sample files would use, and what the policy would remove */
function sampleUsage(p: RetentionPolicy): StorageUsage {
  const byKind: StorageUsage["byKind"] = [
    { kind: "photo", files: 412, bytes: 412 * 210_000 },
    { kind: "video", files: 58, bytes: 58 * 9_800_000 },
    { kind: "voice", files: 236, bytes: 236 * 120_000 },
    { kind: "document", files: 189, bytes: 189 * 480_000 },
  ];
  const share = (days: number) => (p.enabled ? Math.max(0, Math.min(0.6, 30 / days - 0.05)) : 0);
  const due = byKind.map((k) => {
    const days = k.kind === "photo" ? p.photoDays : k.kind === "video" ? p.videoDays : k.kind === "voice" ? p.voiceDays : p.documentDays;
    const f = share(days) * (p.keepOpenCases ? 0.7 : 1);
    return { files: Math.round(k.files * f), bytes: Math.round(k.bytes * f) };
  });
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(3, 0, 0, 0);
  return {
    totalBytes: byKind.reduce((s, k) => s + k.bytes, 0),
    byKind,
    dueForRemoval: { files: due.reduce((s, d) => s + d.files, 0) + (p.enabled ? 6 : 0), bytes: due.reduce((s, d) => s + d.bytes, 0) },
    nextRunAt: tomorrow.toISOString(),
    lastRun: { at: new Date(Date.now() - DAY + 2 * HOUR).toISOString(), removedFiles: 14, freedBytes: 96_000_000 },
  };
}

// ─── Live events: polled from the backend (/admin/team-chat/live) every 10 s; a gentle sample feed otherwise ────

type Listener = (e: LiveEvent) => void;
const listeners = new Set<Listener>();
let timer: ReturnType<typeof setInterval> | null = null;
let timerMode: "live" | "sample" | null = null;
let tick = 0;
let since = 0;

const SAMPLE_LINES = ["Reached the ghat 🙏", "Ji sir, noted.", "Sending the photo now", "Family is asking for the driver number", "Done ✅", "On my way, 10 minutes"];

function sampleTick() {
  const convs = sampleConversations({});
  if (!convs.length) return;
  tick += 1;
  const c = convs[tick % Math.min(5, convs.length)];
  const [a, b] = tick % 2 ? [c.participants[1], c.participants[0]] : [c.participants[0], c.participants[1]];
  const at = new Date().toISOString();
  const event: LiveEvent =
    tick % 3 === 0
      ? { type: "presence", person: a, online: !a.online, at }
      : tick % 3 === 1
        ? { type: "message", conversationId: c.id, from: a, to: b, preview: SAMPLE_LINES[tick % SAMPLE_LINES.length], at }
        : { type: "read", conversationId: c.id, by: b, at };
  listeners.forEach((l) => l(event));
}

/** What happened on the team chat since the last poll (the backend answers with its own clock for the next one) */
async function liveTick() {
  if (typeof document !== "undefined" && document.hidden) return;
  try {
    const res = await api.get<{ events: LiveEvent[]; now: number }>(`/admin/team-chat/live?since=${since}`, { forceFresh: true });
    since = res.now;
    res.events.forEach((e) => listeners.forEach((l) => l(e)));
  } catch {
    // A missed poll is fine: the next one covers the same time
  }
}

/** Live events for the pages: real ones from the backend, or in sample mode a made-up event every 20 seconds. */
export function subscribeLive(listener: Listener, sample: boolean) {
  listeners.add(listener);
  const mode = sample ? "sample" : "live";
  if (timer && timerMode !== mode) {
    clearInterval(timer);
    timer = null;
  }
  if (!timer) {
    timerMode = mode;
    if (mode === "live") {
      since = Date.now();
      timer = setInterval(liveTick, 10_000);
    } else timer = setInterval(sampleTick, 20_000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
      timerMode = null;
    }
  };
}
