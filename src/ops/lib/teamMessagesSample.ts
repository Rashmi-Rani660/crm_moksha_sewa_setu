import type {
  PairType,
  TeamConversation,
  TeamMessage,
  TeamPerson,
  TeamPersonStats,
  TeamQuery,
  TeamShare,
  TeamStats,
} from "./teamMessagesApi";

/*
 * SAMPLE DATA for the Volunteer-Staff Messages pages, used only while the backend's /admin/team-chat/* endpoints do
 * not exist (they answer 404). Made-up people and messages, dated relative to today so the date filters work. Every
 * page marks it as sample data.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const STAFF: TeamPerson[] = [
  { id: "s1", name: "Rohit Verma", role: "staff", designation: "Case Manager", department: "Operations", phone: "+91 98100 00001" },
  { id: "s2", name: "Priya Sharma", role: "staff", designation: "Field Coordinator", department: "Field Services", phone: "+91 98100 00002" },
  { id: "s3", name: "Ankit Joshi", role: "staff", designation: "Logistics Lead", department: "Transport", phone: "+91 98100 00003" },
  { id: "s4", name: "Neha Kapoor", role: "staff", designation: "Family Support", department: "Family Care", phone: "+91 98100 00004" },
  { id: "s5", name: "Vikas Mehta", role: "staff", designation: "Documentation Officer", department: "Records", phone: "+91 98100 00005" },
];

const VOLUNTEERS: TeamPerson[] = [
  { id: "v1", name: "Sanjay Kumar", role: "volunteer", designation: "Volunteer", department: "Noida", phone: "+91 98110 00011" },
  { id: "v2", name: "Pooja Singh", role: "volunteer", designation: "Volunteer", department: "Delhi", phone: "+91 98110 00012" },
  { id: "v3", name: "Manish Yadav", role: "volunteer", designation: "Volunteer", department: "Haridwar", phone: "+91 98110 00013" },
  { id: "v4", name: "Kavita Rawat", role: "volunteer", designation: "Volunteer", department: "Varanasi", phone: "+91 98110 00014" },
  { id: "v5", name: "Deepak Tiwari", role: "volunteer", designation: "Volunteer", department: "Prayagraj", phone: "+91 98110 00015" },
  { id: "v6", name: "Ritu Bansal", role: "volunteer", designation: "Volunteer", department: "Ghaziabad", phone: "+91 98110 00016" },
];

const PEOPLE = [...STAFF, ...VOLUNTEERS];
const person = (id: string) => PEOPLE.find((p) => p.id === id)!;

// Who is online, and when the others were last seen (minutes ago)
const ONLINE = new Set(["s1", "s2", "v1", "v3"]);
const LAST_SEEN_MIN: Record<string, number> = { s3: 42, s4: 180, s5: 1500, v2: 25, v4: 300, v5: 2900, v6: 75 };

/** One line of a sample chat: who wrote it ("a" / "b"), what, and how long after the previous line (minutes) */
type Line = { by: "a" | "b"; after: number } & (
  | { text: string }
  | { photo: string }
  | { video: string; size: number }
  | { doc: string; size: number }
  | { voice: number }
  | { location: string }
);

const SCRIPTS: Line[][] = [
  [
    { by: "a", after: 0, text: "Namaste Sanjay ji, family has reached the ghat. Please be there by 11:30." },
    { by: "b", after: 4, text: "Ji sir, I am on my way. 15 minutes." },
    { by: "a", after: 2, location: "Harish Chandra Ghat" },
    { by: "b", after: 18, photo: "IMG_20261204_1148.jpg" },
    { by: "b", after: 1, text: "Reached. Samagri is ready." },
    { by: "a", after: 3, voice: 14 },
    { by: "b", after: 2, text: "Theek hai sir 🙏" },
  ],
  [
    { by: "a", after: 0, text: "Pooja, please share the death certificate copy for MS/26-27/12/004." },
    { by: "b", after: 12, doc: "Death Certificate - MS-26-27-12-004.pdf", size: 412_000 },
    { by: "a", after: 5, text: "Received, thank you. Aadhaar of the son also needed." },
    { by: "b", after: 30, photo: "aadhaar_front.jpg" },
    { by: "b", after: 1, photo: "aadhaar_back.jpg" },
    { by: "a", after: 8, text: "All good. Case documents complete ✅" },
  ],
  [
    { by: "a", after: 0, text: "Vehicle for Haridwar leaves at 5 AM tomorrow. Please confirm the family count." },
    { by: "b", after: 20, voice: 22 },
    { by: "a", after: 6, text: "So 6 people plus the pandit ji. Booking the Tempo Traveller." },
    { by: "b", after: 3, text: "Yes sir. I will receive them at Har Ki Pauri." },
  ],
  [
    { by: "a", after: 0, text: "Kavita ji, live event link is working on your side?" },
    { by: "b", after: 7, text: "Yes, the family abroad joined. Sending a short clip." },
    { by: "b", after: 2, video: "VID_20261203_0912.mp4", size: 2_400_000 },
    { by: "a", after: 9, text: "Very good. Please keep the stream on till the end." },
    { by: "b", after: 1, voice: 6 },
  ],
  [
    { by: "a", after: 0, text: "Priya, today's expense sheet for case 001?" },
    { by: "b", after: 25, doc: "Expense Sheet - 03 Dec.xlsx", size: 38_000 },
    { by: "a", after: 10, text: "Approved. Bills photos also please." },
    { by: "b", after: 14, photo: "bill_wood.jpg" },
    { by: "b", after: 1, photo: "bill_samagri.jpg" },
  ],
  [
    { by: "a", after: 0, text: "Deepak ji, asthi kalash collection is at 4 PM." },
    { by: "b", after: 40, text: "Noted. Which gate?" },
    { by: "a", after: 2, location: "Gate 2, Sangam Parking" },
    { by: "b", after: 90, text: "Collected and handed over to the family 🙏" },
  ],
  [
    { by: "a", after: 0, text: "Ankit, the van driver number please." },
    { by: "b", after: 3, text: "+91 98xxxx 4521, Ramesh bhai." },
    { by: "a", after: 1, text: "Thanks!" },
  ],
  [
    { by: "a", after: 0, text: "Ritu, can you cover tomorrow's morning shift at Ghaziabad?" },
    { by: "b", after: 55, voice: 31 },
    { by: "a", after: 4, text: "Okay, I will update the roster." },
  ],
  [
    { by: "a", after: 0, text: "Neha, family wants the 13th day ceremony details." },
    { by: "b", after: 15, doc: "Terahvi Ceremony Guide.pdf", size: 820_000 },
    { by: "a", after: 6, text: "Forwarding to them. Thanks." },
  ],
  [
    { by: "a", after: 0, text: "Manish bhai, photo of the arrangement please." },
    { by: "b", after: 9, photo: "arrangement.jpg" },
    { by: "a", after: 2, text: "👍 Perfect." },
  ],
  [
    { by: "a", after: 0, text: "Hello Pooja, are you available on Saturday?" },
    { by: "b", after: 120, text: "Yes, available after 10 AM." },
  ],
  [
    { by: "a", after: 0, text: "Vikas, please upload the signed consent form to the case." },
    { by: "b", after: 35, doc: "Consent Form Signed.pdf", size: 256_000 },
  ],
];

// Pair of people for each script, and how many days ago the chat ended
const PAIRS: { a: string; b: string; caseNo?: string; endedDaysAgo: number; endHour: number; unread: number }[] = [
  { a: "s1", b: "v1", caseNo: "MS/26-27/12/001", endedDaysAgo: 0, endHour: 12, unread: 0 },
  { a: "s4", b: "v2", caseNo: "MS/26-27/12/004", endedDaysAgo: 0, endHour: 10, unread: 0 },
  { a: "s3", b: "v3", caseNo: "MS/26-27/12/002", endedDaysAgo: 1, endHour: 19, unread: 1 },
  { a: "s2", b: "v4", caseNo: "MS/26-27/12/003", endedDaysAgo: 1, endHour: 9, unread: 1 },
  { a: "s1", b: "s2", caseNo: "MS/26-27/12/001", endedDaysAgo: 2, endHour: 18, unread: 0 },
  { a: "s2", b: "v5", caseNo: "MS/26-27/11/019", endedDaysAgo: 3, endHour: 16, unread: 0 },
  { a: "s1", b: "s3", endedDaysAgo: 4, endHour: 11, unread: 0 },
  { a: "s4", b: "v6", endedDaysAgo: 5, endHour: 20, unread: 1 },
  { a: "s1", b: "s4", caseNo: "MS/26-27/11/021", endedDaysAgo: 8, endHour: 14, unread: 0 },
  { a: "s2", b: "v3", caseNo: "MS/26-27/11/017", endedDaysAgo: 12, endHour: 13, unread: 0 },
  { a: "v1", b: "v2", endedDaysAgo: 18, endHour: 21, unread: 1 },
  { a: "s1", b: "s5", caseNo: "MS/26-27/11/011", endedDaysAgo: 26, endHour: 17, unread: 0 },
];

const pairType = (a: TeamPerson, b: TeamPerson): PairType => (a.role === b.role ? `${a.role}-${b.role}` : "staff-volunteer");

/** Everything, built once per page load (dates relative to now) */
function build() {
  const now = Date.now();
  const today = new Date();
  const conversations: TeamConversation[] = [];
  const messages: TeamMessage[] = [];
  const shares: TeamShare[] = [];

  PAIRS.forEach((pair, i) => {
    const id = `sample-c${i + 1}`;
    const a = person(pair.a);
    const b = person(pair.b);
    const script = SCRIPTS[i];
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() - pair.endedDaysAgo, pair.endHour, 20).getTime();
    const span = script.reduce((sum, l) => sum + l.after, 0) * MIN;
    let at = Math.min(end, now - 5 * MIN) - span;
    const chat: TeamMessage[] = script.map((line, j) => {
      at += line.after * MIN;
      const sender = line.by === "a" ? a : b;
      const other = line.by === "a" ? b : a;
      const unreadTail = j >= script.length - pair.unread;
      const base = {
        id: `${id}-m${j + 1}`,
        conversationId: id,
        senderId: sender.id,
        deliveredTo: [sender.id, other.id],
        readBy: unreadTail ? [sender.id] : [sender.id, other.id],
        createdAt: new Date(at).toISOString(),
      };
      if ("text" in line) return { ...base, kind: "text", text: line.text };
      if ("location" in line)
        return { ...base, kind: "location", location: { title: line.location, subtitle: "Shared live location", url: "https://maps.google.com" } };
      if ("photo" in line) return { ...base, kind: "image", file: { url: "", name: line.photo, size: 180_000, mimeType: "image/jpeg" } };
      if ("video" in line) return { ...base, kind: "file", file: { url: "", name: line.video, size: line.size, mimeType: "video/mp4" } };
      if ("voice" in line)
        return { ...base, kind: "file", file: { url: "", name: `voice-${line.voice}s-${at}.m4a`, size: line.voice * 8_000, mimeType: "audio/mp4" } };
      const mime = /\.pdf$/i.test(line.doc) ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      return { ...base, kind: "file", file: { url: "", name: line.doc, size: line.size, mimeType: mime } };
    });
    messages.push(...chat);

    chat.forEach((m) => {
      if (!m.file) return;
      const kind = m.kind === "image" ? "photo" : m.file.mimeType?.startsWith("audio/") ? "voice" : m.file.mimeType?.startsWith("video/") ? "video" : "document";
      shares.push({
        id: `${m.id}-share`,
        sharedBy: person(m.senderId),
        sharedWith: m.senderId === a.id ? b : a,
        source: "chat",
        file: { ...m.file, kind },
        caseNo: pair.caseNo,
        conversationId: id,
        createdAt: m.createdAt,
      });
    });

    const last = chat[chat.length - 1];
    // Time to answer: each change of speaker, from the other person's last message
    const gaps: number[] = [];
    chat.forEach((m, j) => {
      if (j > 0 && m.senderId !== chat[j - 1].senderId) gaps.push((new Date(m.createdAt).getTime() - new Date(chat[j - 1].createdAt).getTime()) / MIN);
    });
    // A chat with unread messages at the end still waits for the other person's answer
    const waiting = pair.unread > 0 ? (last.senderId === a.id ? b : a) : null;
    conversations.push({
      id,
      participants: [a, b],
      pairType: pairType(a, b),
      lastMessage: { senderId: last.senderId, kind: last.kind, text: last.text ?? last.file?.name ?? last.location?.title },
      lastMessageAt: last.createdAt,
      messageCount: chat.length,
      fileCount: chat.filter((m) => m.file).length,
      unreadCount: pair.unread,
      caseNos: pair.caseNo ? [pair.caseNo] : [],
      awaitingReply: waiting ? { personId: waiting.id, since: last.createdAt } : undefined,
      avgReplyMin: gaps.length ? gaps.reduce((x, y) => x + y, 0) / gaps.length : undefined,
      createdAt: chat[0].createdAt,
    });
  });

  // Two documents shared from the Shared Documents screen (not in a chat); one later unshared
  shares.push(
    {
      id: "sample-share-1",
      sharedBy: person("s5"),
      sharedWith: person("v1"),
      source: "share",
      file: { url: "", name: "Volunteer Handbook 2026.pdf", size: 1_900_000, mimeType: "application/pdf", kind: "document", docLabel: "Handbook" },
      createdAt: new Date(now - 6 * DAY).toISOString(),
    },
    {
      id: "sample-share-2",
      sharedBy: person("s4"),
      sharedWith: person("v4"),
      source: "share",
      file: { url: "", name: "Family Contact List.xlsx", size: 22_000, mimeType: "application/vnd.ms-excel", kind: "document" },
      caseNo: "MS/26-27/12/003",
      unsharedAt: new Date(now - 1 * DAY).toISOString(),
      createdAt: new Date(now - 2 * DAY).toISOString(),
    }
  );

  const people = PEOPLE.map((p) => ({
    ...p,
    online: ONLINE.has(p.id),
    lastSeenAt: ONLINE.has(p.id) ? new Date(now).toISOString() : new Date(now - (LAST_SEEN_MIN[p.id] ?? 600) * MIN).toISOString(),
  }));
  const withPresence = (p: TeamPerson) => people.find((x) => x.id === p.id) ?? p;
  conversations.forEach((c) => (c.participants = [withPresence(c.participants[0]), withPresence(c.participants[1])]));

  return { conversations: conversations.sort((x, y) => (y.lastMessageAt ?? "").localeCompare(x.lastMessageAt ?? "")), messages, shares, people };
}

let cache: ReturnType<typeof build> | null = null;
const data = () => (cache ??= build());

const inRange = (iso: string | undefined, q: TeamQuery) =>
  !!iso && (!q.from || iso >= q.from) && (!q.to || iso <= q.to);
const matches = (q: TeamQuery, ...texts: (string | undefined)[]) => {
  const needle = (q.search || "").trim().toLowerCase();
  return !needle || texts.some((t) => (t || "").toLowerCase().includes(needle));
};

export function sampleConversations(q: TeamQuery): TeamConversation[] {
  return data().conversations.filter(
    (c) =>
      inRange(c.lastMessageAt, q) &&
      (!q.pairType || q.pairType === "all" || c.pairType === q.pairType) &&
      matches(q, c.participants[0].name, c.participants[1].name, c.lastMessage?.text, ...(c.caseNos ?? []))
  );
}

export function sampleMessages(conversationId: string): TeamMessage[] {
  return data().messages.filter((m) => m.conversationId === conversationId);
}

export function sampleShares(q: TeamQuery): TeamShare[] {
  return data()
    .shares.filter(
      (s) =>
        inRange(s.createdAt, q) &&
        (!q.kind || q.kind === "all" || s.file.kind === q.kind) &&
        matches(q, s.file.name, s.sharedBy.name, s.sharedWith.name, s.caseNo)
    )
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt));
}

export function samplePeople(q: TeamQuery): TeamPersonStats[] {
  const { people, messages, conversations } = data();
  const msgs = messages.filter((m) => inRange(m.createdAt, q));
  return people
    .filter((p) => (!q.role || q.role === "all" || p.role === q.role) && matches(q, p.name, p.designation, p.department, p.phone))
    .map((p) => {
      const mine = msgs.filter((m) => m.senderId === p.id);
      // Their answers: a message of theirs right after the other person's, in the same chat
      const replies: number[] = [];
      msgs.forEach((m, i) => {
        const prev = msgs[i - 1];
        if (m.senderId === p.id && prev && prev.conversationId === m.conversationId && prev.senderId !== p.id)
          replies.push((new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime()) / MIN);
      });
      return {
        avgReplyMin: replies.length ? replies.reduce((x, y) => x + y, 0) / replies.length : undefined,
        slowReplies: replies.filter((r) => r > 30).length,
        ...p,
        conversations: conversations.filter((c) => c.participants.some((x) => x.id === p.id) && inRange(c.lastMessageAt, q)).length,
        messagesSent: mine.length,
        filesShared: mine.filter((m) => m.file).length,
        voiceMessages: mine.filter((m) => m.file?.mimeType?.startsWith("audio/")).length,
        lastActiveAt: mine.length ? mine[mine.length - 1].createdAt : p.lastSeenAt,
      };
    })
    .sort((x, y) => y.messagesSent - x.messagesSent);
}

export function sampleStats(q: TeamQuery): TeamStats {
  const { messages, conversations, people } = data();
  const msgs = messages.filter((m) => inRange(m.createdAt, q));
  const convs = conversations.filter((c) => inRange(c.lastMessageAt, q));
  const active = new Set(msgs.map((m) => m.senderId));
  const isRole = (id: string, role: string) => people.find((p) => p.id === id)?.role === role;
  const count = (fn: (m: TeamMessage) => boolean) => msgs.filter(fn).length;

  const days = new Map<string, { messages: number; conversations: Set<string> }>();
  msgs.forEach((m) => {
    const d = new Date(m.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const day = days.get(key) ?? { messages: 0, conversations: new Set<string>() };
    day.messages += 1;
    day.conversations.add(m.conversationId);
    days.set(key, day);
  });

  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, messages: count((m) => new Date(m.createdAt).getHours() === hour) }));
  const pairs: PairType[] = ["staff-volunteer", "staff-staff", "volunteer-volunteer"];

  return {
    totals: {
      conversations: convs.length,
      messages: msgs.length,
      activePeople: active.size,
      staffActive: [...active].filter((id) => isRole(id, "staff")).length,
      volunteersActive: [...active].filter((id) => isRole(id, "volunteer")).length,
      files: count((m) => !!m.file),
      photos: count((m) => m.kind === "image"),
      videos: count((m) => !!m.file?.mimeType?.startsWith("video/")),
      documents: count((m) => m.kind === "file" && !/^(audio|video|image)\//.test(m.file?.mimeType || "")),
      voice: count((m) => !!m.file?.mimeType?.startsWith("audio/")),
      locations: count((m) => m.kind === "location"),
      unread: convs.reduce((sum, c) => sum + c.unreadCount, 0),
      staffVolunteerChats: convs.filter((c) => c.pairType === "staff-volunteer").length,
      onlineNow: people.filter((p) => p.online).length,
      avgReplyMin: (() => {
        const r = convs.filter((c) => c.avgReplyMin !== undefined);
        return r.length ? r.reduce((x, c) => x + (c.avgReplyMin ?? 0), 0) / r.length : 0;
      })(),
      awaitingReply: convs.filter((c) => c.awaitingReply && Date.now() - new Date(c.awaitingReply.since).getTime() > 30 * MIN).length,
    },
    daily: [...days.entries()]
      .sort(([x], [y]) => x.localeCompare(y))
      .map(([date, d]) => ({ date, messages: d.messages, conversations: d.conversations.size })),
    byPair: pairs.map((pairType) => ({ pairType, conversations: convs.filter((c) => c.pairType === pairType).length })),
    hourly,
  };
}
