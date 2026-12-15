"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import {
  AlertOctagon,
  BatteryFull,
  Bell,
  BellOff,
  BellRing,
  Briefcase,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  FileImage,
  FileText,
  HandHeart,
  Megaphone,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Signal,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
  Wifi,
  X,
} from "lucide-react";
import { BADGE, PageHeader, badge, iconBtn, mutedText, outlineBtn, panel, primaryBtn, ringShadow, rowText, searchInput } from "@/ops/components/chatbot/chatbotTheme";
import { formatDateTime, timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, PersonAvatar, SampleDataBanner, Skeleton, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { fileSize, teamMessagesApi, type TeamConversation, type TeamPersonStats } from "@/ops/lib/teamMessagesApi";
import { teamExtrasApi, type Announcement, type AnnouncementPriority, type Audience, type AudienceKind } from "@/ops/lib/teamMessagesExtras";
import { errorMessage } from "@/ops/lib/errorMessage";

/*
 * Volunteer-Staff Messages → Announcements: the admin writes once to everyone, all staff, all volunteers, the team of a
 * case or chosen people — now or at a set time. It lands in the apps' Announcements chat (read-only there) and, if
 * chosen, as a push notification. Past announcements show who received and read them; the unread can be reminded.
 */

const AUDIENCES: { key: AudienceKind; label: string; sub: string; icon: typeof Users; tint: string }[] = [
  { key: "everyone", label: "Everyone", sub: "Staff + volunteers", icon: Users, tint: "#0A2B5E" },
  { key: "staff", label: "All staff", sub: "Moksha Sewa app", icon: ShieldCheck, tint: "#134698" },
  { key: "volunteers", label: "All volunteers", sub: "Volunteer app", icon: HandHeart, tint: "#23714a" },
  { key: "case", label: "A case team", sub: "People on one case", icon: Briefcase, tint: "#e85a05" },
  { key: "people", label: "Chosen people", sub: "Pick by name", icon: UserCheck, tint: "#7c3aed" },
];

const PRIORITY: Record<AnnouncementPriority, { label: string; sub: string; icon: typeof Bell; color: string; soft: string; border: string }> = {
  normal: { label: "Normal", sub: "Regular update", icon: Bell, color: "#0A2B5E", soft: "#eef3fb", border: "#c9d6ec" },
  important: { label: "Important", sub: "Pinned on top", icon: Star, color: "#e85a05", soft: "#fff4ea", border: "#fdc89c" },
  urgent: { label: "Urgent", sub: "Loud alert, pinned", icon: AlertOctagon, color: "#c62828", soft: "#ffebee", border: "#ef9a9a" },
};

/** Ready-made drafts to start from */
const TEMPLATES: { label: string; title: string; body: string; priority: AnnouncementPriority; audience: AudienceKind }[] = [
  {
    label: "Duty timing change",
    title: "Duty timings changed from tomorrow",
    body: "From tomorrow, ghat duties will start at 7:30 AM. Please plan your travel accordingly and inform your coordinator if you cannot make it.",
    priority: "important",
    audience: "everyone",
  },
  {
    label: "Team meeting",
    title: "Team meeting — Sunday 10 AM",
    body: "Monthly review meeting at the Ashram office on Sunday at 10 AM. Please be on time and bring your pending case updates.",
    priority: "normal",
    audience: "staff",
  },
  {
    label: "Urgent help needed",
    title: "Urgent: volunteers needed today",
    body: "We need 2 volunteers at Harish Chandra Ghat by 4 PM today. Please reply in your chat with your coordinator if you can come.",
    priority: "urgent",
    audience: "volunteers",
  },
  {
    label: "Holiday notice",
    title: "Office closed on Monday",
    body: "The office will stay closed on Monday. Field duties continue as usual — for any emergency call the helpline.",
    priority: "normal",
    audience: "everyone",
  },
];

const TITLE_MAX = 80;
const BODY_MAX = 1000;

const audienceText = (a: Audience, people: TeamPersonStats[]) =>
  a.kind === "everyone"
    ? "Everyone"
    : a.kind === "staff"
      ? "All staff"
      : a.kind === "volunteers"
        ? "All volunteers"
        : a.kind === "case"
          ? `Case team · ${a.caseNo}`
          : `${a.personIds?.length ?? 0} people${a.personIds?.length ? ` · ${a.personIds.map((id) => people.find((p) => p.id === id)?.name.split(" ")[0]).filter(Boolean).slice(0, 3).join(", ")}` : ""}`;

/** Local "yyyy-mm-ddThh:mm" for a datetime-local input */
const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const until = (iso: string) => {
  const min = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  if (min < 60) return `in ${Math.max(1, min)} min`;
  if (min < 24 * 60) return `in ${Math.round(min / 60)} hr`;
  return `in ${Math.round(min / 1440)} days`;
};

/** Photo or document icon for an attachment */
function FileGlyph({ f, className }: { f?: { mimeType?: string; type?: string } | null; className?: string }) {
  return (f?.mimeType || f?.type || "").startsWith("image/") ? <FileImage className={className} /> : <FileText className={className} />;
}

/** A send time less than a minute away (checked when Send is pressed) */
const isPastOrNow = (d: Date) => d.getTime() < Date.now() + 60_000;

type HistoryTab = "all" | "sent" | "scheduled";

export default function TeamAnnouncementsPage() {
  const [reload, setReload] = useState(0);
  const history = useTeamData(`${reload}`, () => teamExtrasApi.announcements(), [] as Announcement[], "Could not load the announcements.");
  const peopleData = useTeamData("people", () => teamMessagesApi.people({}), [] as TeamPersonStats[]);
  const chatsData = useTeamData("chats", () => teamMessagesApi.conversations({}), [] as TeamConversation[]);
  const people = peopleData.data;
  const caseNos = useMemo(() => [...new Set(chatsData.data.flatMap((c) => c.caseNos ?? []))].sort().reverse(), [chatsData.data]);

  // ── The form
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<AudienceKind>("everyone");
  const [caseNo, setCaseNo] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [pickSearch, setPickSearch] = useState("");
  const [push, setPush] = useState(true);
  const [priority, setPriority] = useState<AnnouncementPriority>("normal");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [scheduleAt, setScheduleAt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const formTop = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [toast, setToast] = useState("");
  const [scheduleErr, setScheduleErr] = useState("");

  // ── Announcements changed on this page (sent, reminded, cancelled), shown at once
  const [added, setAdded] = useState<Announcement[]>([]);
  const [patched, setPatched] = useState<Record<string, Announcement>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const caseTeam = useMemo(() => {
    const no = caseNo || caseNos[0];
    const ids = new Set(chatsData.data.filter((c) => c.caseNos?.includes(no ?? "")).flatMap((c) => c.participants.map((p) => p.id)));
    return people.filter((p) => ids.has(p.id));
  }, [caseNo, caseNos, chatsData.data, people]);

  const groupOf = (k: AudienceKind) =>
    k === "everyone"
      ? people
      : k === "staff"
        ? people.filter((p) => p.role === "staff")
        : k === "volunteers"
          ? people.filter((p) => p.role === "volunteer")
          : k === "people"
            ? people.filter((p) => picked.includes(p.id))
            : caseTeam;
  const recipients = groupOf(kind);
  const reach = recipients.length;
  const audience: Audience = { kind, caseNo: kind === "case" ? caseNo || caseNos[0] : undefined, personIds: kind === "people" ? picked : undefined };

  const scheduleDate = scheduleAt ? new Date(scheduleAt) : null;
  const problems = {
    title: title.trim().length < 3 ? "Write a title (3 letters or more)." : "",
    body: body.trim().length < 3 ? "Write the message." : "",
    audience: reach === 0 ? (kind === "people" ? "Pick at least one person." : "Nobody in this group yet.") : "",
    schedule: when === "later" && !scheduleDate ? "Pick a date and time." : scheduleErr,
  };
  const ready = !Object.values(problems).some(Boolean) && !sending;

  const reset = () => {
    setTitle("");
    setBody("");
    setFile(null);
    setPicked([]);
    setPriority("normal");
    setWhen("now");
    setScheduleAt("");
    setTouched(false);
    setSendError("");
  };

  const send = async () => {
    setSending(true);
    setSendError("");
    try {
      const r = await teamExtrasApi.sendAnnouncement({
        title: title.trim(),
        body: body.trim(),
        audience,
        push,
        priority,
        file,
        scheduledAt: when === "later" && scheduleDate ? scheduleDate.toISOString() : undefined,
      });
      setAdded((list) => [r.data, ...list]);
      setToast(when === "later" ? `Scheduled for ${formatDateTime(r.data.sentAt)}` : `Sent to ${r.data.recipients} people`);
      setConfirming(false);
      reset();
    } catch (e) {
      setSendError(errorMessage(e) || "Could not send the announcement.");
      setConfirming(false);
    } finally {
      setSending(false);
    }
  };

  const tryToSend = () => {
    setTouched(true);
    const tooSoon = when === "later" && !!scheduleDate && isPastOrNow(scheduleDate);
    setScheduleErr(tooSoon ? "Pick a time in the future." : "");
    if (ready && !tooSoon) setConfirming(true);
  };

  const applyTemplate = (t: (typeof TEMPLATES)[number]) => {
    setTitle(t.title);
    setBody(t.body);
    setPriority(t.priority);
    setKind(t.audience);
    setTouched(false);
  };

  const duplicate = (a: Announcement) => {
    setTitle(a.title);
    setBody(a.body);
    setPriority(a.priority);
    setKind(a.audience.kind);
    if (a.audience.caseNo) setCaseNo(a.audience.caseNo);
    if (a.audience.personIds) setPicked(a.audience.personIds);
    setPush(a.push);
    setWhen("now");
    setTouched(false);
    formTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const remind = async (a: Announcement) => {
    setBusy(a.id);
    try {
      const r = await teamExtrasApi.remindUnread(a.id);
      setPatched((p) => ({ ...p, [a.id]: r.data }));
      setToast(`Reminder sent to ${a.unread?.length ?? a.recipients - a.read} people`);
    } catch (e) {
      setSendError(errorMessage(e) || "Could not send the reminder.");
    } finally {
      setBusy("");
    }
  };

  const cancel = async (a: Announcement) => {
    setBusy(a.id);
    try {
      await teamExtrasApi.cancelAnnouncement(a.id);
      setRemoved((r) => [...r, a.id]);
      setToast("Scheduled announcement cancelled");
    } catch (e) {
      setSendError(errorMessage(e) || "Could not cancel it.");
    } finally {
      setBusy("");
    }
  };

  // ── History
  const all = useMemo(() => {
    const ids = new Set(added.map((a) => a.id));
    return [...added, ...history.data.filter((a) => !ids.has(a.id))]
      .filter((a) => !removed.includes(a.id))
      .map((a) => patched[a.id] ?? a)
      .sort((x, y) => (x.status === y.status ? y.sentAt.localeCompare(x.sentAt) : x.status === "scheduled" ? -1 : 1));
  }, [added, history.data, removed, patched]);
  const [tab, setTab] = useState<HistoryTab>("all");
  const [hSearch, setHSearch] = useState("");
  const shown = all.filter(
    (a) => (tab === "all" || a.status === tab) && (!hSearch.trim() || `${a.title} ${a.body}`.toLowerCase().includes(hSearch.trim().toLowerCase()))
  );

  const sentList = all.filter((a) => a.status === "sent");
  const reached = sentList.reduce((s, a) => s + a.recipients, 0);
  const readRate = reached ? Math.round((sentList.reduce((s, a) => s + a.read, 0) / reached) * 100) : 0;
  const waiting = history.loading && !history.data.length;

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  };

  const filteredPick = people.filter((p) => !pickSearch.trim() || p.name.toLowerCase().includes(pickSearch.trim().toLowerCase()));
  const P = PRIORITY[priority];

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={Megaphone}
        title={
          <span className="flex items-center gap-[10px]">
            Announcements <SourceChip source={history.source} />
          </span>
        }
        sub="Send one message to everyone, all staff, all volunteers, a case team or chosen people"
      >
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${history.loading ? "animate-spin" : ""}`} />
        </button>
      </PageHeader>

      {history.source === "sample" && <SampleDataBanner />}
      {history.error && (
        <div className="mb-[12px]">
          <ErrorBox message={history.error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 gap-[10px] lg:grid-cols-4">
        <StatCard title="Announcements Sent" value={waiting ? "—" : String(sentList.length)} icon={Megaphone} tone="navy" note="All time" onClick={() => setTab("sent")} active={tab === "sent"} />
        <StatCard title="People Reached" value={waiting ? "—" : String(reached)} icon={Users} tone="blue" note="Across all sends" />
        <StatCard title="Read Rate" value={waiting ? "—" : `${readRate}%`} icon={CheckCheck} tone="green" note="Opened in the app" />
        <StatCard title="Scheduled" value={waiting ? "—" : String(all.length - sentList.length)} icon={CalendarClock} tone="orange" note="Waiting to go out" onClick={() => setTab("scheduled")} active={tab === "scheduled"} />
      </div>

      {/* ── Compose + preview ── */}
      <div ref={formTop} className="mt-[14px] grid scroll-mt-[12px] gap-[14px] xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className={`${panel} !overflow-visible`} style={ringShadow}>
          {/* Header */}
          <div className="relative overflow-hidden rounded-t-[7px] bg-gradient-to-r from-[#0A2B5E] via-[#123a78] to-[#134698] px-[16px] py-[12px] text-white">
            <span className="pointer-events-none absolute -right-[20px] -top-[30px] h-[110px] w-[110px] rounded-full bg-white/5" />
            <span className="pointer-events-none absolute -bottom-[40px] right-[60px] h-[90px] w-[90px] rounded-full bg-[#fd6e15]/15" />
            <div className="relative flex flex-wrap items-center gap-[10px]">
              <span className="grid h-[32px] w-[32px] place-items-center rounded-[9px] bg-white/10 ring-1 ring-white/20">
                <Send className="h-[15px] w-[15px]" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[11.5px] font-bold">New Announcement</h2>
                <p className="text-[8px] text-white/70">Reaches the phones of the people you choose, in their Announcements chat.</p>
              </div>
            </div>
            <div className="relative mt-[10px] flex flex-wrap items-center gap-[5px]">
              <span className="flex items-center gap-[3px] text-[7.5px] font-bold uppercase tracking-wide text-white/60">
                <Sparkles className="h-[10px] w-[10px] text-[#ffb27a]" /> Start from
              </span>
              {TEMPLATES.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => applyTemplate(t)}
                  className="rounded-full border border-white/20 bg-white/10 px-[9px] py-[3px] text-[8px] font-semibold text-white transition hover:border-white/40 hover:bg-white/20"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#f0f0ec]">
            {/* Step 1 — audience */}
            <Step n={1} title="Who should get it" hint={`${reach} ${reach === 1 ? "person" : "people"}`} error={touched ? problems.audience : ""}>
              <div className="grid grid-cols-2 gap-[7px] sm:grid-cols-3 2xl:grid-cols-5">
                {AUDIENCES.map((a) => {
                  const on = kind === a.key;
                  const fixed = a.key !== "people" && a.key !== "case";
                  return (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() => setKind(a.key)}
                      className={`relative flex flex-col items-start gap-[6px] rounded-[9px] border p-[9px] text-left transition ${
                        on ? "border-transparent bg-white" : "border-[#e8e5df] bg-[#fcfcfb] hover:border-[#cbd5e1] hover:bg-white"
                      }`}
                      style={on ? { boxShadow: `0 0 0 2px ${a.tint}, 0 6px 16px -8px ${a.tint}80` } : undefined}
                    >
                      <span className="flex w-full items-center justify-between">
                        <span className="grid h-[26px] w-[26px] place-items-center rounded-[7px]" style={{ background: `${a.tint}14`, color: a.tint }}>
                          <a.icon className="h-[13px] w-[13px]" />
                        </span>
                        {on ? (
                          <CheckCircle2 className="h-[14px] w-[14px]" style={{ color: a.tint }} />
                        ) : (
                          fixed && <span className="rounded-full bg-[#f1f5f9] px-[6px] py-[1px] text-[7.5px] font-bold text-[#475569]">{groupOf(a.key).length}</span>
                        )}
                      </span>
                      <span>
                        <span className={`block ${rowText}`}>{a.label}</span>
                        <span className={`block ${mutedText}`}>{a.sub}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {kind === "case" && (
                <div className="mt-[10px] rounded-[9px] border border-[#e8e5df] bg-[#fcfcfb] p-[10px]">
                  <label htmlFor="ann-case" className="mb-[6px] block text-[8px] font-bold text-[#475569]">
                    Case
                  </label>
                  <div className="relative">
                    <select
                      id="ann-case"
                      value={audience.caseNo ?? ""}
                      onChange={(e) => setCaseNo(e.target.value)}
                      className="h-[32px] w-full appearance-none rounded-[6px] border border-[#e8e5df] bg-white px-[10px] pr-[28px] text-[9px] font-semibold text-[#1e293b] outline-none focus:border-[#134698]/40 focus:ring-2 focus:ring-[#134698]/10"
                    >
                      {caseNos.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-[9px] top-1/2 h-[12px] w-[12px] -translate-y-1/2 text-[#94a3b8]" />
                  </div>
                  <div className="mt-[8px] flex flex-wrap gap-[5px]">
                    {caseTeam.map((p) => (
                      <span key={p.id} className="flex items-center gap-[5px] rounded-full border border-[#e2e8f0] bg-white py-[2px] pl-[2px] pr-[8px]">
                        <PersonAvatar person={p} size={18} ring={false} />
                        <span className="text-[8px] font-semibold text-[#334155]">{p.name}</span>
                      </span>
                    ))}
                    {caseTeam.length === 0 && <span className={mutedText}>No staff or volunteer is chatting about this case yet.</span>}
                  </div>
                </div>
              )}

              {kind === "people" && (
                <div className="mt-[10px] overflow-hidden rounded-[9px] border border-[#e8e5df]">
                  <div className="flex items-center gap-[8px] border-b border-[#f0f0ec] bg-[#fcfcfb] px-[8px] py-[6px]">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#94a3b8]" />
                      <input value={pickSearch} onChange={(e) => setPickSearch(e.target.value)} placeholder="Find a person…" className={searchInput} />
                    </div>
                    <button type="button" onClick={() => setPicked(filteredPick.map((p) => p.id))} className="text-[8px] font-semibold text-[#134698] hover:underline">
                      Select all
                    </button>
                    {picked.length > 0 && (
                      <button type="button" onClick={() => setPicked([])} className="text-[8px] font-semibold text-[#64748b] hover:underline">
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="grid max-h-[170px] grid-cols-1 overflow-y-auto p-[4px] sm:grid-cols-2">
                    {filteredPick.map((p) => {
                      const on = picked.includes(p.id);
                      return (
                        <label key={p.id} className={`flex cursor-pointer items-center gap-[8px] rounded-[6px] px-[6px] py-[5px] transition ${on ? "bg-[#f3efff]" : "hover:bg-slate-50"}`}>
                          <input type="checkbox" checked={on} onChange={() => setPicked((l) => (on ? l.filter((x) => x !== p.id) : [...l, p.id]))} className="h-[13px] w-[13px] accent-[#7c3aed]" />
                          <PersonAvatar person={p} size={22} ring={false} />
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate ${rowText}`}>{p.name}</span>
                            <span className={`block ${mutedText}`}>{p.role === "staff" ? "Staff" : "Volunteer"}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </Step>

            {/* Step 2 — message */}
            <Step n={2} title="Write the message">
              <div className="space-y-[10px]">
                <div>
                  <label htmlFor="ann-title" className="mb-[5px] flex items-center justify-between text-[8px] font-bold text-[#475569]">
                    Title
                    <span className={title.length > TITLE_MAX - 10 ? "text-[#b45309]" : "text-[#94a3b8]"}>
                      {title.length}/{TITLE_MAX}
                    </span>
                  </label>
                  <input
                    id="ann-title"
                    value={title}
                    maxLength={TITLE_MAX}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Winter timings from 1 December"
                    className={`h-[34px] w-full rounded-[7px] border px-[11px] text-[9.5px] font-semibold text-[#1e293b] outline-none transition focus:ring-2 ${
                      touched && problems.title ? "border-[#ef9a9a] focus:ring-[#ef4444]/10" : "border-[#e8e5df] focus:border-[#134698]/40 focus:ring-[#134698]/10"
                    }`}
                  />
                  {touched && problems.title && <p className="mt-[3px] text-[7.5px] font-semibold text-[#c62828]">{problems.title}</p>}
                </div>
                <div>
                  <label htmlFor="ann-body" className="mb-[5px] flex items-center justify-between text-[8px] font-bold text-[#475569]">
                    Message
                    <span className={body.length > BODY_MAX - 100 ? "text-[#b45309]" : "text-[#94a3b8]"}>
                      {body.length}/{BODY_MAX}
                    </span>
                  </label>
                  <div
                    className={`overflow-hidden rounded-[7px] border transition focus-within:ring-2 ${
                      touched && problems.body ? "border-[#ef9a9a] focus-within:ring-[#ef4444]/10" : "border-[#e8e5df] focus-within:border-[#134698]/40 focus-within:ring-[#134698]/10"
                    }`}
                  >
                    <textarea
                      id="ann-body"
                      value={body}
                      maxLength={BODY_MAX}
                      rows={5}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Write the announcement…"
                      className="block w-full resize-y px-[11px] py-[9px] text-[9.5px] leading-[1.55] text-[#1e293b] outline-none"
                    />
                    <span className="block h-[3px] bg-[#f1f5f9]">
                      <span className="block h-full transition-all" style={{ width: `${(body.length / BODY_MAX) * 100}%`, background: body.length > BODY_MAX - 100 ? "#f59e0b" : "#134698" }} />
                    </span>
                  </div>
                  {touched && problems.body && <p className="mt-[3px] text-[7.5px] font-semibold text-[#c62828]">{problems.body}</p>}
                </div>

                {/* Attachment */}
                <input ref={fileInput} type="file" className="hidden" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                {file ? (
                  <div className="flex items-center gap-[10px] rounded-[8px] border border-[#c9d6ec] bg-[#f5f8fd] px-[10px] py-[8px]">
                    <span className="grid h-[32px] w-[32px] place-items-center rounded-[7px] bg-white text-[#134698] shadow-sm">
                      <FileGlyph f={file} className="h-[15px] w-[15px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${rowText}`}>{file.name}</span>
                      <span className={mutedText}>{fileSize(file.size)} · attached</span>
                    </span>
                    <button type="button" onClick={() => fileInput.current?.click()} className="text-[8px] font-semibold text-[#134698] hover:underline">
                      Change
                    </button>
                    <button type="button" onClick={() => setFile(null)} aria-label="Remove file" className="grid h-[24px] w-[24px] place-items-center rounded-[6px] text-[#94a3b8] hover:bg-white hover:text-[#c62828]">
                      <Trash2 className="h-[12px] w-[12px]" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                    className={`flex w-full items-center justify-center gap-[8px] rounded-[8px] border border-dashed px-[12px] py-[12px] text-[8.5px] font-semibold transition ${
                      dragging ? "border-[#fd6e15] bg-[#fff7f0] text-[#e85a05]" : "border-[#cbd5e1] bg-[#fcfcfb] text-[#475569] hover:border-[#134698]/50 hover:text-[#134698]"
                    }`}
                  >
                    <UploadCloud className="h-[15px] w-[15px]" />
                    <span>
                      Drop a file here or <span className="text-[#134698] underline">browse</span>
                      <span className={`ml-[6px] ${mutedText}`}>Photo, PDF, Word or Excel</span>
                    </span>
                  </button>
                )}
              </div>
            </Step>

            {/* Step 3 — delivery */}
            <Step n={3} title="How and when" error={touched ? problems.schedule : ""}>
              <div className="grid gap-[12px] lg:grid-cols-2">
                <div>
                  <p className="mb-[5px] text-[8px] font-bold text-[#475569]">Priority</p>
                  <div className="grid grid-cols-3 gap-[5px]">
                    {(Object.keys(PRIORITY) as AnnouncementPriority[]).map((k) => {
                      const p = PRIORITY[k];
                      const on = priority === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setPriority(k)}
                          className="flex flex-col items-center gap-[3px] rounded-[8px] border px-[6px] py-[7px] text-center transition"
                          style={on ? { borderColor: p.color, background: p.soft, boxShadow: `0 0 0 1px ${p.color}` } : { borderColor: "#e8e5df" }}
                        >
                          <p.icon className="h-[13px] w-[13px]" style={{ color: on ? p.color : "#94a3b8" }} />
                          <span className="text-[8.5px] font-bold" style={{ color: on ? p.color : "#334155" }}>
                            {p.label}
                          </span>
                          <span className="text-[7px] text-[#64748b]">{p.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-[8px]">
                  <div>
                    <p className="mb-[5px] text-[8px] font-bold text-[#475569]">Send</p>
                    <div className="grid grid-cols-2 gap-[2px] rounded-[8px] border border-[#e8e5df] bg-[#f8fafc] p-[3px]">
                      {(["now", "later"] as const).map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => {
                            setWhen(w);
                            if (w === "later" && !scheduleAt) {
                              const d = new Date(Date.now() + 60 * 60_000);
                              d.setMinutes(0, 0, 0);
                              setScheduleAt(localInput(d));
                            }
                          }}
                          className={`flex items-center justify-center gap-[5px] rounded-[6px] py-[5px] text-[8.5px] font-semibold transition ${
                            when === w ? "bg-white text-[#0A2B5E] shadow-sm ring-1 ring-[#e2e8f0]" : "text-[#64748b] hover:text-[#334155]"
                          }`}
                        >
                          {w === "now" ? <Send className="h-[11px] w-[11px]" /> : <CalendarClock className="h-[11px] w-[11px]" />}
                          {w === "now" ? "Right now" : "Schedule"}
                        </button>
                      ))}
                    </div>
                    {when === "later" && (
                      <input
                        type="datetime-local"
                        aria-label="Send at"
                        value={scheduleAt}
                        onChange={(e) => {
                          setScheduleAt(e.target.value);
                          setScheduleErr("");
                        }}
                        className={`mt-[6px] h-[32px] w-full rounded-[6px] border px-[10px] text-[9px] font-semibold text-[#1e293b] outline-none focus:ring-2 ${
                          touched && problems.schedule ? "border-[#ef9a9a] focus:ring-[#ef4444]/10" : "border-[#e8e5df] focus:border-[#134698]/40 focus:ring-[#134698]/10"
                        }`}
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={push}
                    onClick={() => setPush(!push)}
                    className={`flex w-full items-center gap-[8px] rounded-[8px] border px-[10px] py-[7px] text-left transition ${push ? "border-[#c9d6ec] bg-[#f5f8fd]" : "border-[#e8e5df] bg-white"}`}
                  >
                    {push ? <BellRing className="h-[13px] w-[13px] text-[#134698]" /> : <BellOff className="h-[13px] w-[13px] text-[#94a3b8]" />}
                    <span className="min-w-0 flex-1">
                      <span className={`block ${rowText}`}>Push notification</span>
                      <span className={`block ${mutedText}`}>{push ? "Pops up on their phone" : "Only inside the app"}</span>
                    </span>
                    <span className={`relative h-[16px] w-[28px] shrink-0 rounded-full transition ${push ? "bg-[#134698]" : "bg-[#cbd5e1]"}`}>
                      <span className={`absolute top-[2px] h-[12px] w-[12px] rounded-full bg-white shadow transition-all ${push ? "left-[14px]" : "left-[2px]"}`} />
                    </span>
                  </button>
                </div>
              </div>
            </Step>
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 z-[5] flex flex-wrap items-center justify-between gap-[10px] rounded-b-[7px] border-t border-[#e8e5df] bg-white/95 px-[16px] py-[10px] backdrop-blur">
            <div className="flex min-w-0 items-center gap-[8px]">
              <span className="flex -space-x-[7px]">
                {recipients.slice(0, 5).map((p) => (
                  <PersonAvatar key={p.id} person={p} size={22} />
                ))}
              </span>
              <p className="text-[8.5px] text-[#475569]">
                <b className="text-[#0A2B5E]">{reach}</b> {reach === 1 ? "person" : "people"} ·{" "}
                <span style={{ color: P.color }} className="font-semibold">
                  {P.label}
                </span>
                {push ? " · Push on" : ""}
                {when === "later" && scheduleDate ? ` · ${formatDateTime(scheduleDate.toISOString())}` : ""}
              </p>
            </div>
            {sendError && <p className="text-[8px] font-semibold text-[#c62828]">{sendError}</p>}
            <div className="flex gap-[6px]">
              <button type="button" onClick={reset} className={outlineBtn}>
                Clear
              </button>
              <button type="button" onClick={tryToSend} disabled={sending} className={primaryBtn}>
                {when === "later" ? <CalendarClock className="h-[12px] w-[12px]" /> : <Send className="h-[12px] w-[12px]" />}
                {when === "later" ? "Schedule announcement" : "Send announcement"}
              </button>
            </div>
          </div>
        </section>

        <PhonePreview title={title} body={body} priority={priority} push={push} file={file} />
      </div>

      {/* ── History ── */}
      <section className={`mt-[14px] ${panel}`} style={ringShadow}>
        <div className="flex flex-wrap items-center gap-[8px] border-b border-[#e8e5df] px-[14px] py-[10px]">
          <span className="grid h-[26px] w-[26px] place-items-center rounded-[7px] bg-[#0A2B5E] text-white">
            <Megaphone className="h-[13px] w-[13px]" />
          </span>
          <div className="mr-auto">
            <h2 className="text-[10.5px] font-bold text-[#0f172a]">Announcement History</h2>
            <p className={mutedText}>{all.length} in total · scheduled on top, then newest first</p>
          </div>
          <div className="flex gap-[2px] rounded-[6px] border border-[#e8e5df] bg-[#fafafa] p-[2px]">
            {(
              [
                ["all", "All", all.length],
                ["sent", "Sent", sentList.length],
                ["scheduled", "Scheduled", all.length - sentList.length],
              ] as const
            ).map(([k, label, n]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`flex items-center gap-[4px] rounded-[4px] px-[9px] py-[3px] text-[8px] font-semibold transition ${tab === k ? "bg-[#0A2B5E] text-white" : "text-[#334155] hover:bg-white"}`}
              >
                {label}
                <span className={`rounded-full px-[5px] text-[7px] ${tab === k ? "bg-white/20" : "bg-[#e2e8f0]"}`}>{n}</span>
              </button>
            ))}
          </div>
          <div className="relative w-[210px]">
            <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[12px] w-[12px] -translate-y-1/2 text-[#94a3b8]" />
            <input value={hSearch} onChange={(e) => setHSearch(e.target.value)} placeholder="Search announcements…" className={searchInput} />
          </div>
        </div>

        <div className="grid gap-[10px] p-[12px] lg:grid-cols-2">
          {waiting &&
            Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="rounded-[10px] border border-[#eef0f3] p-[12px]">
                <Skeleton className="h-[12px] w-[55%]" />
                <Skeleton className="mt-[8px] h-[30px] w-full" />
                <Skeleton className="mt-[10px] h-[8px] w-[70%]" />
              </div>
            ))}
          {shown.map((a) => (
            <HistoryCard key={a.id} a={a} people={people} busy={busy === a.id} onRemind={() => remind(a)} onCancel={() => cancel(a)} onDuplicate={() => duplicate(a)} />
          ))}
          {!waiting && shown.length === 0 && (
            <div className="col-span-full flex flex-col items-center gap-[6px] py-[34px] text-center">
              <span className="grid h-[42px] w-[42px] place-items-center rounded-full bg-[#eef3fb] text-[#0A2B5E]">
                <Megaphone className="h-[19px] w-[19px]" />
              </span>
              <p className={rowText}>No announcements here</p>
              <p className={mutedText}>{hSearch ? "Nothing matches your search." : "Write one above — it lands on their phones at once."}</p>
            </div>
          )}
        </div>
      </section>

      {/* ── Confirm ── */}
      {confirming && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-[#0b1530]/45 p-[16px] backdrop-blur-[2px]" onClick={() => !sending && setConfirming(false)}>
          <div role="dialog" aria-modal="true" className="w-full max-w-[400px] overflow-hidden rounded-[12px] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="h-[4px]" style={{ background: P.color }} />
            <div className="p-[16px]">
              <div className="flex items-start gap-[10px]">
                <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px]" style={{ background: P.soft, color: P.color }}>
                  {when === "later" ? <CalendarClock className="h-[16px] w-[16px]" /> : <Send className="h-[16px] w-[16px]" />}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[11px] font-bold text-[#0f172a]">{when === "later" ? "Schedule this announcement?" : "Send this announcement?"}</h3>
                  <p className="mt-[2px] text-[8.5px] text-[#475569]">
                    {when === "later" && scheduleDate ? `It goes out ${formatDateTime(scheduleDate.toISOString())}. You can cancel it before then.` : "It reaches their phones right away and cannot be taken back."}
                  </p>
                </div>
              </div>
              <dl className="mt-[12px] space-y-[6px] rounded-[8px] border border-[#eef0f3] bg-[#fafbfc] p-[10px] text-[8.5px]">
                <Row label="Title">{title}</Row>
                <Row label="To">
                  {audienceText(audience, people)} · {reach} {reach === 1 ? "person" : "people"}
                </Row>
                <Row label="Priority">
                  <span style={{ color: P.color }} className="font-bold">
                    {P.label}
                  </span>
                </Row>
                <Row label="Push">{push ? "Yes" : "No"}</Row>
                {file && <Row label="File">{file.name}</Row>}
              </dl>
              <div className="mt-[14px] flex justify-end gap-[6px]">
                <button type="button" onClick={() => setConfirming(false)} disabled={sending} className={outlineBtn}>
                  Go back
                </button>
                <button type="button" onClick={send} disabled={sending} className={primaryBtn}>
                  {sending ? <RefreshCw className="h-[12px] w-[12px] animate-spin" /> : when === "later" ? <CalendarClock className="h-[12px] w-[12px]" /> : <Send className="h-[12px] w-[12px]" />}
                  {when === "later" ? "Yes, schedule" : `Yes, send to ${reach}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div className="fixed bottom-[18px] right-[18px] z-[90] flex items-center gap-[8px] rounded-[10px] bg-[#0f2a1c] px-[12px] py-[9px] text-white shadow-[0_14px_34px_-12px_rgba(0,0,0,0.5)]">
          <CheckCircle2 className="h-[14px] w-[14px] text-[#4ade80]" />
          <span className="text-[9px] font-semibold">{toast}</span>
          <button type="button" onClick={() => setToast("")} aria-label="Close" className="ml-[4px] text-white/60 hover:text-white">
            <X className="h-[12px] w-[12px]" />
          </button>
        </div>
      )}
    </div>
  );
}

function Step({ n, title, hint, error, children }: { n: number; title: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="px-[16px] py-[13px]">
      <div className="mb-[9px] flex items-center gap-[8px]">
        <span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-[#0A2B5E] text-[8px] font-bold text-white">{n}</span>
        <h3 className="text-[9.5px] font-bold text-[#0A2B5E]">{title}</h3>
        {hint && <span className={`${badge} ${BADGE.navy}`}>{hint}</span>}
        {error && <span className="ml-auto text-[7.5px] font-semibold text-[#c62828]">{error}</span>}
      </div>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-[10px]">
      <dt className="w-[52px] shrink-0 font-semibold text-[#64748b]">{label}</dt>
      <dd className="min-w-0 flex-1 break-words font-semibold text-[#1e293b]">{children}</dd>
    </div>
  );
}

/** How it looks on the phone: the push on the lock screen, and the message in the app */
function PhonePreview({ title, body, priority, push, file }: { title: string; body: string; priority: AnnouncementPriority; push: boolean; file: File | null }) {
  const [view, setView] = useState<"lock" | "app">("app");
  const P = PRIORITY[priority];
  const t = title || "Announcement title";
  const b = body || "Your message shows here as you type.";
  return (
    <aside className="xl:sticky xl:top-[12px] xl:self-start">
      <div className="mb-[8px] flex items-center justify-between">
        <p className="text-[9px] font-bold text-[#0A2B5E]">Live preview</p>
        <div className="flex gap-[2px] rounded-[6px] border border-[#e8e5df] bg-[#fafafa] p-[2px]">
          {(["app", "lock"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} className={`rounded-[4px] px-[8px] py-[2px] text-[7.5px] font-semibold ${view === v ? "bg-[#0A2B5E] text-white" : "text-[#475569]"}`}>
              {v === "app" ? "In the app" : "Lock screen"}
            </button>
          ))}
        </div>
      </div>
      <div className="mx-auto w-[250px] rounded-[34px] bg-[#111827] p-[7px] shadow-[0_24px_50px_-18px_rgba(10,43,94,0.55)] ring-1 ring-black/40">
        <div className="relative h-[470px] overflow-hidden rounded-[28px]">
          {/* Status bar */}
          <div className={`absolute inset-x-0 top-0 z-10 flex items-center justify-between px-[18px] pt-[9px] text-[8px] font-semibold ${view === "lock" ? "text-white" : "text-[#0f172a]"}`}>
            <span>9:41</span>
            <span className="absolute left-1/2 top-[7px] h-[16px] w-[70px] -translate-x-1/2 rounded-full bg-[#111827]" />
            <span className="flex items-center gap-[3px]">
              <Signal className="h-[9px] w-[9px]" />
              <Wifi className="h-[9px] w-[9px]" />
              <BatteryFull className="h-[11px] w-[11px]" />
            </span>
          </div>

          {view === "lock" ? (
            <div className="flex h-full flex-col bg-gradient-to-b from-[#1c3d78] via-[#2a4f8f] to-[#e88a4a] px-[12px] pt-[48px]">
              <p className="text-center text-[9px] font-medium text-white/80">Friday, 4 December</p>
              <p className="text-center text-[44px] font-light leading-none tracking-tight text-white">9:41</p>
              <div className="mt-[22px]">
                {push ? (
                  <div className="rounded-[14px] bg-white/85 p-[9px] shadow-lg backdrop-blur">
                    <div className="flex items-center gap-[5px]">
                      <span className="grid h-[16px] w-[16px] place-items-center rounded-[4px] bg-[#fd6e15] text-white">
                        <Megaphone className="h-[9px] w-[9px]" />
                      </span>
                      <span className="text-[7.5px] font-bold uppercase tracking-wide text-[#334155]">Moksha Sewa</span>
                      <span className="ml-auto text-[7px] text-[#64748b]">now</span>
                    </div>
                    <p className="mt-[4px] truncate text-[9px] font-bold text-[#0f172a]">
                      {priority === "urgent" ? "🚨 " : priority === "important" ? "⭐ " : ""}
                      {t}
                    </p>
                    <p className="line-clamp-3 text-[8px] leading-[1.4] text-[#334155]">{b}</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-[4px] rounded-[14px] bg-black/25 px-[10px] py-[14px] text-center text-white/90">
                    <BellOff className="h-[16px] w-[16px]" />
                    <p className="text-[8.5px] font-semibold">No push notification</p>
                    <p className="text-[7.5px] text-white/70">They will see it when they open the app.</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col bg-[#eef2f7]">
              <div className="bg-white px-[12px] pb-[8px] pt-[32px] shadow-sm">
                <div className="flex items-center gap-[7px]">
                  <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-gradient-to-br from-[#fd6e15] to-[#e85a05] text-white">
                    <Megaphone className="h-[12px] w-[12px]" />
                  </span>
                  <div>
                    <p className="text-[9.5px] font-bold text-[#0f172a]">Announcements</p>
                    <p className="text-[7px] text-[#64748b]">From Moksha Sewa admin</p>
                  </div>
                </div>
              </div>
              <div className="flex-1 space-y-[8px] overflow-y-auto px-[10px] py-[10px]">
                <div className="flex justify-center">
                  <span className="rounded-[6px] bg-white px-[8px] py-[2px] text-[7px] font-semibold text-[#64748b] shadow-xs">Today</span>
                </div>
                <div
                  className="overflow-hidden rounded-[12px] rounded-tl-[3px] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.12)]"
                  style={priority !== "normal" ? { boxShadow: `0 0 0 1.5px ${P.border}` } : undefined}
                >
                  {priority !== "normal" && (
                    <div className="flex items-center gap-[4px] px-[9px] py-[4px] text-[7px] font-bold uppercase tracking-wide" style={{ background: P.soft, color: P.color }}>
                      <P.icon className="h-[9px] w-[9px]" /> {P.label}
                    </div>
                  )}
                  <div className="p-[9px]">
                    <p className={`text-[9.5px] font-bold leading-[1.35] ${title ? "text-[#0f172a]" : "text-[#94a3b8]"}`}>{t}</p>
                    <p className={`mt-[3px] whitespace-pre-wrap break-words text-[8.5px] leading-[1.5] ${body ? "text-[#334155]" : "text-[#94a3b8]"}`}>{b}</p>
                    {file && (
                      <div className="mt-[7px] flex items-center gap-[6px] rounded-[7px] border border-[#e2e8f0] bg-[#f8fafc] px-[7px] py-[5px]">
                        <FileGlyph f={file} className="h-[13px] w-[13px] shrink-0 text-[#134698]" />
                        <span className="min-w-0">
                          <span className="block truncate text-[7.5px] font-semibold text-[#0f172a]">{file.name}</span>
                          <span className="block text-[6.5px] text-[#64748b]">{fileSize(file.size)}</span>
                        </span>
                      </div>
                    )}
                    <p className="mt-[4px] text-right text-[6.5px] text-[#94a3b8]">9:41 AM</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-center gap-[5px] border-t border-[#e2e8f0] bg-white py-[9px] text-[7.5px] font-medium text-[#94a3b8]">
                <ShieldCheck className="h-[10px] w-[10px]" /> Only admins can post here
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

/** Read progress as a ring */
function Ring({ pct, color }: { pct: number; color: string }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid h-[44px] w-[44px] shrink-0 place-items-center">
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="#edf2f8" strokeWidth="4.5" />
        <circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeWidth="4.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} className="transition-all duration-700" />
      </svg>
      <span className="text-[8.5px] font-bold text-[#0f172a]">{pct}%</span>
    </span>
  );
}

function HistoryCard({
  a,
  people,
  busy,
  onRemind,
  onCancel,
  onDuplicate,
}: {
  a: Announcement;
  people: TeamPersonStats[];
  busy: boolean;
  onRemind: () => void;
  onCancel: () => void;
  onDuplicate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const P = PRIORITY[a.priority];
  const scheduled = a.status === "scheduled";
  const readPct = a.recipients ? Math.round((a.read / a.recipients) * 100) : 0;
  const deliveredPct = a.recipients ? Math.round((a.delivered / a.recipients) * 100) : 0;
  const unread = a.unread ?? [];
  const unreadCount = a.unread ? a.unread.length : Math.max(0, a.recipients - a.read);
  // Reminded within the last hour: no second reminder yet
  const remindedRecently = !!a.remindedAt && /min|just now/i.test(timeAgo(a.remindedAt));

  return (
    <article className="relative overflow-hidden rounded-[10px] border border-[#e8e5df] bg-white transition hover:border-[#cbd5e1] hover:shadow-[0_8px_22px_-14px_rgba(10,43,94,0.45)]">
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: scheduled ? "#94a3b8" : P.color }} />
      <div className="flex gap-[10px] py-[11px] pl-[14px] pr-[12px]">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-[5px]">
            {scheduled ? (
              <span className={`${badge} ${BADGE.grey}`}>
                <Clock3 className="h-[10px] w-[10px]" /> Scheduled · {until(a.sentAt)}
              </span>
            ) : (
              a.priority !== "normal" && (
                <span className="inline-flex items-center gap-[3px] rounded-[4px] border px-[6px] py-[1px] text-[7px] font-bold uppercase" style={{ color: P.color, background: P.soft, borderColor: P.border }}>
                  <P.icon className="h-[9px] w-[9px]" /> {P.label}
                </span>
              )
            )}
            <span className={`${badge} ${BADGE.navy}`}>{audienceText(a.audience, people)}</span>
            {a.push && (
              <span className={`${badge} ${BADGE.blue}`} title="Sent as a push notification">
                <BellRing className="h-[10px] w-[10px]" />
              </span>
            )}
          </div>
          <h3 className="mt-[6px] truncate text-[10px] font-bold text-[#0f172a]">{a.title}</h3>
          <p className={`mt-[2px] text-[8.5px] leading-[1.5] text-[#475569] ${open ? "whitespace-pre-wrap" : "line-clamp-2"}`}>{a.body}</p>
          {a.file && (
            <span className="mt-[6px] inline-flex max-w-full items-center gap-[5px] rounded-[6px] border border-[#e2e8f0] bg-[#f8fafc] px-[7px] py-[3px] text-[8px] font-semibold text-[#134698]">
              <Paperclip className="h-[10px] w-[10px] shrink-0" />
              <FileGlyph f={a.file} className="h-[10px] w-[10px] shrink-0" />
              <span className="truncate">{a.file.name}</span>
              {a.file.size ? <span className="shrink-0 font-medium text-[#94a3b8]">{fileSize(a.file.size)}</span> : null}
            </span>
          )}
          <p className={`mt-[6px] ${mutedText}`}>{scheduled ? `Goes out ${formatDateTime(a.sentAt)} · by ${a.sentBy}` : `${a.sentBy} · ${timeAgo(a.sentAt)} · ${formatDateTime(a.sentAt)}`}</p>
        </div>
        {!scheduled && (
          <div className="flex shrink-0 flex-col items-center gap-[2px]">
            <Ring pct={readPct} color={readPct >= 80 ? "#23714a" : readPct >= 50 ? "#e85a05" : "#c62828"} />
            <span className="text-[7px] font-semibold text-[#64748b]">read</span>
          </div>
        )}
      </div>

      {!scheduled && (
        <div className="grid grid-cols-3 gap-px border-t border-[#f0f0ec] bg-[#f0f0ec] text-center">
          <Metric label="Sent to" value={a.recipients} />
          <Metric label="Delivered" value={`${a.delivered} · ${deliveredPct}%`} />
          <Metric label="Read" value={a.read} tone="#23714a" />
        </div>
      )}

      {/* Who has not read */}
      {!scheduled && open && unreadCount > 0 && (
        <div className="border-t border-[#f0f0ec] bg-[#fffbf5] px-[14px] py-[8px]">
          <p className="mb-[5px] text-[7.5px] font-bold uppercase tracking-wide text-[#b45309]">Not read yet · {unreadCount}</p>
          <div className="flex flex-wrap gap-[5px]">
            {unread.map((p) => (
              <span key={p.id} className="flex items-center gap-[4px] rounded-full border border-[#fde68a] bg-white py-[2px] pl-[2px] pr-[7px]">
                <PersonAvatar person={p} size={16} ring={false} />
                <span className="text-[7.5px] font-semibold text-[#334155]">{p.name}</span>
              </span>
            ))}
            {!unread.length && <span className={mutedText}>{unreadCount} people</span>}
          </div>
          {a.remindedAt && <p className={`mt-[5px] ${mutedText}`}>Last reminded {timeAgo(a.remindedAt)}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-[5px] border-t border-[#f0f0ec] px-[12px] py-[7px]">
        {!scheduled && (
          <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-[3px] text-[8px] font-semibold text-[#475569] hover:text-[#0A2B5E]">
            {unreadCount > 0 ? `${unreadCount} not read` : "Everyone read it"}
            {unreadCount > 0 ? <ChevronDown className={`h-[11px] w-[11px] transition ${open ? "rotate-180" : ""}`} /> : <CheckCheck className="h-[11px] w-[11px] text-[#23714a]" />}
          </button>
        )}
        <div className="ml-auto flex gap-[5px]">
          <button type="button" onClick={onDuplicate} className="flex h-[24px] items-center gap-[4px] rounded-[5px] px-[8px] text-[8px] font-semibold text-[#475569] hover:bg-[#f1f5f9]" title="Write a new one from this">
            <Copy className="h-[11px] w-[11px]" /> Use again
          </button>
          {scheduled ? (
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="flex h-[24px] items-center gap-[4px] rounded-[5px] border border-[#ef9a9a] bg-[#fff5f5] px-[8px] text-[8px] font-semibold text-[#c62828] hover:bg-[#ffebee] disabled:opacity-50"
            >
              {busy ? <RefreshCw className="h-[11px] w-[11px] animate-spin" /> : <X className="h-[11px] w-[11px]" />} Cancel
            </button>
          ) : (
            unreadCount > 0 && (
              <button
                type="button"
                onClick={onRemind}
                disabled={busy || remindedRecently}
                title={a.remindedAt ? `Last reminded ${timeAgo(a.remindedAt)}` : "Send it again to those who have not read it"}
                className="flex h-[24px] items-center gap-[4px] rounded-[5px] border border-[#fdc89c] bg-[#fff7f0] px-[8px] text-[8px] font-semibold text-[#e85a05] hover:bg-[#fff0e3] disabled:opacity-50"
              >
                {busy ? <RefreshCw className="h-[11px] w-[11px] animate-spin" /> : <BellRing className="h-[11px] w-[11px]" />}
                {remindedRecently ? "Reminded" : `Remind ${unreadCount}`}
              </button>
            )
          )}
        </div>
      </div>
    </article>
  );
}

function Metric({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="bg-white px-[6px] py-[6px]">
      <p className="text-[7px] font-semibold uppercase tracking-wide text-[#94a3b8]">{label}</p>
      <p className="text-[9px] font-bold" style={{ color: tone ?? "#0A2B5E" }}>
        {value}
      </p>
    </div>
  );
}
