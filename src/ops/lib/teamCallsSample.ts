import type { PairType, TeamPerson } from "./teamMessagesApi";
import {
  NOT_ANSWERED,
  outcomeOf,
  type AdminTeamCall,
  type CallOutcome,
  type CallPage,
  type CallQuery,
  type TeamCallPersonStats,
  type TeamCallStats,
  type TeamCallStatus,
} from "./teamCallsApi";

/*
 * SAMPLE DATA for the Moksha Sewa Calls pages, used only while the backend's /admin/team-calls/* endpoints do not exist
 * (they answer 404). Made-up people and calls, dated relative to now so the date filters work, and the same on every
 * load (a seeded random). Every page marks it as sample data.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const PEOPLE: TeamPerson[] = [
  { id: "s1", name: "Rohit Verma", role: "staff", designation: "Case Manager", department: "Operations", phone: "+91 98100 00001", online: true },
  { id: "s2", name: "Priya Sharma", role: "staff", designation: "Field Coordinator", department: "Field Services", phone: "+91 98100 00002", online: true },
  { id: "s3", name: "Ankit Joshi", role: "staff", designation: "Logistics Lead", department: "Transport", phone: "+91 98100 00003" },
  { id: "s4", name: "Neha Kapoor", role: "staff", designation: "Family Support", department: "Family Care", phone: "+91 98100 00004" },
  { id: "s5", name: "Vikas Mehta", role: "staff", designation: "Documentation Officer", department: "Records", phone: "+91 98100 00005" },
  { id: "v1", name: "Sanjay Kumar", role: "volunteer", designation: "Volunteer", department: "Noida", phone: "+91 98110 00011", online: true },
  { id: "v2", name: "Pooja Singh", role: "volunteer", designation: "Volunteer", department: "Delhi", phone: "+91 98110 00012" },
  { id: "v3", name: "Manish Yadav", role: "volunteer", designation: "Volunteer", department: "Haridwar", phone: "+91 98110 00013", online: true },
  { id: "v4", name: "Kavita Rawat", role: "volunteer", designation: "Volunteer", department: "Varanasi", phone: "+91 98110 00014" },
  { id: "v5", name: "Deepak Tiwari", role: "volunteer", designation: "Volunteer", department: "Prayagraj", phone: "+91 98110 00015" },
  { id: "v6", name: "Ritu Bansal", role: "volunteer", designation: "Volunteer", department: "Ghaziabad", phone: "+91 98110 00016" },
];

const DEVICES = ["Samsung Galaxy A54", "Redmi Note 13", "iPhone 13", "Vivo Y56", "OnePlus Nord CE 3", "Realme 11", "iPhone 15"];

/** Same numbers on every load */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pairOf = (a: TeamPerson, b: TeamPerson): PairType => (a.role === b.role ? (`${a.role}-${b.role}` as PairType) : "staff-volunteer");

/** Statuses of finished calls, weighted the way real calls tend to go */
const FINISHED: { status: TeamCallStatus; weight: number; reason: string }[] = [
  { status: "ended", weight: 58, reason: "caller_hangup" },
  { status: "missed", weight: 11, reason: "no_answer" },
  { status: "rejected", weight: 8, reason: "rejected" },
  { status: "cancelled", weight: 8, reason: "caller_cancelled" },
  { status: "busy", weight: 4, reason: "receiver_busy" },
  { status: "unavailable", weight: 4, reason: "receiver_unreachable" },
  { status: "timeout", weight: 3, reason: "no_answer" },
  { status: "failed", weight: 4, reason: "connection_lost" },
];
const WEIGHT_SUM = FINISHED.reduce((s, f) => s + f.weight, 0);

const uuid = (rnd: () => number) =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(rnd() * 16);
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });

let cache: { at: number; calls: AdminTeamCall[] } | null = null;

/** All sample calls, newest first (made once a minute, so "now" stays fresh) */
function allCalls(): AdminTeamCall[] {
  const now = Date.now();
  if (cache && now - cache.at < MIN) return cache.calls;
  const rnd = seeded(20261208);
  const iso = (ms: number) => new Date(ms).toISOString();
  const calls: AdminTeamCall[] = [];

  // Two calls going on right now: one talking, one ringing
  const talking = { caller: PEOPLE[0], receiver: PEOPLE[5] };
  calls.push({
    id: uuid(rnd),
    caller: talking.caller,
    receiver: talking.receiver,
    pairType: pairOf(talking.caller, talking.receiver),
    status: "accepted",
    initiatedAt: iso(now - 4 * MIN - 20_000),
    ringingAt: iso(now - 4 * MIN - 18_000),
    answeredAt: iso(now - 4 * MIN - 6_000),
    connectedAt: iso(now - 4 * MIN - 4_000),
    durationSec: 0,
    recording: { status: "pending" },
    callerDevice: DEVICES[0],
    receiverDevice: DEVICES[1],
  });
  calls.push({
    id: uuid(rnd),
    caller: PEOPLE[1],
    receiver: PEOPLE[7],
    pairType: pairOf(PEOPLE[1], PEOPLE[7]),
    status: "ringing",
    initiatedAt: iso(now - 14_000),
    ringingAt: iso(now - 12_000),
    durationSec: 0,
    callerDevice: DEVICES[2],
  });

  // ~45 days of history, busier in the day than at night
  let t = now - 9 * MIN;
  const end = now - 45 * DAY;
  while (t > end) {
    const hour = new Date(t).getHours();
    const busy = hour >= 8 && hour <= 21;
    t -= (busy ? 25 + rnd() * 110 : 120 + rnd() * 300) * MIN;
    if (!busy && rnd() < 0.7) continue;

    const a = PEOPLE[Math.floor(rnd() * PEOPLE.length)];
    let b = PEOPLE[Math.floor(rnd() * PEOPLE.length)];
    // Most calls are staff ↔ volunteer
    if (b.id === a.id || (a.role === b.role && rnd() < 0.55)) {
      const others = PEOPLE.filter((p) => p.id !== a.id && p.role !== a.role);
      b = others[Math.floor(rnd() * others.length)];
    }

    let pick = rnd() * WEIGHT_SUM;
    const f = FINISHED.find((x) => (pick -= x.weight) < 0) ?? FINISHED[0];
    const initiated = t;
    const ringAfter = 1_000 + rnd() * 2_500;
    const reached = f.status !== "unavailable";
    const ringFor = f.status === "busy" ? 0 : 4_000 + rnd() * 22_000;
    const call: AdminTeamCall = {
      id: uuid(rnd),
      caller: a,
      receiver: b,
      pairType: pairOf(a, b),
      status: f.status,
      initiatedAt: iso(initiated),
      ringingAt: reached && f.status !== "busy" ? iso(initiated + ringAfter) : undefined,
      durationSec: 0,
      endReason: f.reason,
      callerDevice: DEVICES[Math.floor(rnd() * DEVICES.length)],
      receiverDevice: reached ? DEVICES[Math.floor(rnd() * DEVICES.length)] : undefined,
    };

    if (f.status === "ended" || f.status === "failed") {
      const answered = initiated + ringAfter + ringFor;
      const talked = f.status === "failed" && rnd() < 0.5 ? 0 : Math.round(rnd() < 0.15 ? 600 + rnd() * 1500 : 20 + rnd() * 420);
      call.answeredAt = iso(answered);
      if (talked > 0) {
        call.connectedAt = iso(answered + 1_500);
        call.durationSec = talked;
        call.endedAt = iso(answered + 1_500 + talked * 1000);
      } else {
        call.endedAt = iso(answered + 6_000);
        call.endReason = "ice_failed";
      }
      if (f.status === "ended") {
        const byCaller = rnd() < 0.55;
        call.endReason = byCaller ? "caller_hangup" : "receiver_hangup";
        call.endedById = byCaller ? a.id : b.id;
      }
      if (talked > 0) {
        const age = now - initiated;
        call.recording =
          age > 90 * DAY
            ? { status: "expired" }
            : rnd() < 0.06
              ? { status: "failed", error: "No recording arrived from the phones" }
              : {
                  status: "ready",
                  durationSec: talked,
                  bytes: Math.round(talked * 16_000 * (0.9 + rnd() * 0.2)),
                  readyAt: iso(new Date(call.endedAt!).getTime() + 40_000),
                  expiresAt: iso(initiated + 90 * DAY),
                };
      }
    } else {
      call.endedAt = iso(initiated + ringAfter + ringFor);
      if (f.status === "rejected") call.endedById = b.id;
      if (f.status === "cancelled") call.endedById = a.id;
    }
    calls.push(call);
  }

  // The newest finished call's recording is still being mixed
  const latestDone = calls.find((c) => c.recording?.status === "ready");
  if (latestDone) latestDone.recording = { status: "processing", durationSec: latestDone.durationSec };

  cache = { at: now, calls };
  return calls;
}

const inRange = (iso: string, q: CallQuery) => (!q.from || iso >= q.from) && (!q.to || iso <= q.to);

function filtered(q: CallQuery) {
  const needle = (q.search || "").trim().toLowerCase();
  const list = allCalls().filter((c) => {
    if (!inRange(c.initiatedAt, q)) return false;
    if (q.pairType && q.pairType !== "all" && c.pairType !== q.pairType) return false;
    const o = outcomeOf(c);
    if (q.outcome && q.outcome !== "all") {
      if (q.outcome === "not_answered" ? !NOT_ANSWERED.includes(o) : o !== q.outcome) return false;
    }
    if (q.role && q.role !== "all" && c.caller.role !== q.role && c.receiver.role !== q.role) return false;
    if (q.personId && c.caller.id !== q.personId && c.receiver.id !== q.personId) return false;
    if (q.peerId && c.caller.id !== q.peerId && c.receiver.id !== q.peerId) return false;
    if (q.recorded && !c.recording) return false;
    if (needle) {
      const hay = `${c.caller.name} ${c.receiver.name} ${c.caller.phone ?? ""} ${c.receiver.phone ?? ""} ${c.id}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  if (q.sort === "oldest") list.sort((x, y) => x.initiatedAt.localeCompare(y.initiatedAt));
  else if (q.sort === "longest") list.sort((x, y) => y.durationSec - x.durationSec);
  return list;
}

const paged = (list: AdminTeamCall[], q: CallQuery): CallPage => {
  const limit = q.limit ?? 50;
  const page = q.page ?? 1;
  const start = (page - 1) * limit;
  return { items: list.slice(start, start + limit), total: list.length, page, limit, hasMore: start + limit < list.length };
};

export const sampleCalls = (q: CallQuery): CallPage => paged(filtered(q), q);

export const sampleCall = (id: string): AdminTeamCall | null => allCalls().find((c) => c.id === id) ?? null;

export const sampleRecordings = (q: CallQuery): CallPage => paged(filtered({ ...q, recorded: true }), q);

export function sampleCallStats(q: CallQuery): TeamCallStats {
  const list = filtered({ from: q.from, to: q.to });
  const finished = list.filter((c) => outcomeOf(c) !== "ongoing");
  const completed = list.filter((c) => outcomeOf(c) === "completed");
  const answered = finished.filter((c) => c.answeredAt);
  const talkSec = completed.reduce((s, c) => s + c.durationSec, 0);
  const ringSecs = answered.map((c) => (new Date(c.answeredAt!).getTime() - new Date(c.ringingAt ?? c.initiatedAt).getTime()) / 1000);
  const count = (o: CallOutcome) => list.filter((c) => outcomeOf(c) === o).length;

  const dayKey = (iso: string) => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const days = new Map<string, TeamCallStats["daily"][number]>();
  [...list].reverse().forEach((c) => {
    const k = dayKey(c.initiatedAt);
    const d = days.get(k) ?? { date: k, calls: 0, completed: 0, notAnswered: 0, talkSec: 0 };
    d.calls += 1;
    const o = outcomeOf(c);
    if (o === "completed") {
      d.completed += 1;
      d.talkSec += c.durationSec;
    } else if (NOT_ANSWERED.includes(o)) d.notAnswered += 1;
    days.set(k, d);
  });

  const pairs = new Map<PairType, { pairType: PairType; calls: number; talkSec: number }>();
  list.forEach((c) => {
    const p = pairs.get(c.pairType) ?? { pairType: c.pairType, calls: 0, talkSec: 0 };
    p.calls += 1;
    p.talkSec += c.durationSec;
    pairs.set(c.pairType, p);
  });

  const reasons = new Map<string, number>();
  finished.forEach((c) => c.endReason && reasons.set(c.endReason, (reasons.get(c.endReason) ?? 0) + 1));

  const active = (role: "staff" | "volunteer") =>
    new Set(list.flatMap((c) => [c.caller, c.receiver]).filter((p) => p.role === role && list.some((c) => c.caller.id === p.id)).map((p) => p.id)).size;

  const outcomes: CallOutcome[] = ["completed", "missed", "declined", "cancelled", "busy", "unreachable", "failed", "ongoing"];
  return {
    totals: {
      calls: list.length,
      completed: completed.length,
      notAnswered: list.filter((c) => NOT_ANSWERED.includes(outcomeOf(c))).length,
      declined: count("declined"),
      failed: count("failed"),
      ongoing: count("ongoing"),
      talkSec,
      avgTalkSec: completed.length ? Math.round(talkSec / completed.length) : 0,
      longestSec: completed.reduce((m, c) => Math.max(m, c.durationSec), 0),
      answerRate: finished.length ? Math.round((answered.length / finished.length) * 100) : 0,
      avgRingSec: ringSecs.length ? Math.round(ringSecs.reduce((s, x) => s + x, 0) / ringSecs.length) : 0,
      recordings: list.filter((c) => c.recording && ["ready", "processing", "pending"].includes(c.recording.status)).length,
      staffVolunteerCalls: list.filter((c) => c.pairType === "staff-volunteer").length,
      staffActive: active("staff"),
      volunteersActive: active("volunteer"),
    },
    daily: [...days.values()],
    byOutcome: outcomes.map((o) => ({ outcome: o, calls: count(o) })).filter((o) => o.calls > 0),
    byPair: [...pairs.values()].sort((x, y) => y.calls - x.calls),
    hourly: Array.from({ length: 24 }, (_, hour) => ({ hour, calls: list.filter((c) => new Date(c.initiatedAt).getHours() === hour).length })),
    endReasons: [...reasons.entries()].map(([reason, calls]) => ({ reason, calls })).sort((x, y) => y.calls - x.calls),
  };
}

export function sampleCallPeople(q: CallQuery): TeamCallPersonStats[] {
  const list = filtered({ from: q.from, to: q.to });
  return PEOPLE.filter((p) => !q.role || q.role === "all" || p.role === q.role)
    .map((p) => {
      const mine = list.filter((c) => c.caller.id === p.id || c.receiver.id === p.id);
      const done = mine.filter((c) => outcomeOf(c) === "completed");
      const talkSec = done.reduce((s, c) => s + c.durationSec, 0);
      return {
        ...p,
        made: mine.filter((c) => c.caller.id === p.id).length,
        received: mine.filter((c) => c.receiver.id === p.id).length,
        completed: done.length,
        missed: mine.filter((c) => c.receiver.id === p.id && NOT_ANSWERED.includes(outcomeOf(c))).length,
        declined: mine.filter((c) => c.receiver.id === p.id && outcomeOf(c) === "declined").length,
        talkSec,
        avgTalkSec: done.length ? Math.round(talkSec / done.length) : 0,
        lastCallAt: mine[0]?.initiatedAt,
      };
    })
    .sort((x, y) => y.made + y.received - (x.made + x.received));
}
