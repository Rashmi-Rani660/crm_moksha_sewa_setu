"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "@/ops/OpsLink";
import { useRouter, useSearchParams } from "@/ops/opsNavigation";
import {
  ArrowDownUp,
  ChevronDown,
  CircleDot,
  Languages,
  ShieldAlert,
  Sparkles,
  ArrowLeft,
  Maximize2,
  Timer,
  BellDot,
  Check,
  CheckCheck,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessagesSquare,
  Mic,
  Phone,
  Play,
  RefreshCw,
  Search,
  Video,
} from "lucide-react";
import { BADGE, PageHeader, badge, iconBtn, mutedText, outlineBtn, panel, ringShadow, rowText, searchInput } from "@/ops/components/chatbot/chatbotTheme";
import DateRangeFilter, { resolveRange, type DateRange } from "@/ops/components/chatbot/DateRangeFilter";
import { dayLabel, downloadCsv, formatDateTime, formatTime, timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, Lightbox, LiveIndicator, LiveToasts, Skeleton, SkeletonRows, WaitingBadge, useLive, useTeamData, MEDIA_STYLE, PersonAvatar, ROLE_STYLE, RoleBadge, SampleDataBanner, SourceChip, presenceLabel } from "@/ops/components/teamMessages/teamMessagesUi";
import {
  MEDIA_LABEL,
  PAIR_LABEL,
  duration,
  fileSize,
  mediaKind,
  previewOf,
  readableName,
  teamMessagesApi,
  voiceSeconds,
  type ConversationPage,
  type PairType,
  type TeamConversation,
  type TeamMessage,
  type TeamPerson,
} from "@/ops/lib/teamMessagesApi";
import { FLAG_LABEL, teamExtrasApi, type ChatSummary, type FlaggedMessage, type VoiceTranscript } from "@/ops/lib/teamMessagesExtras";

/*
 * Volunteer-Staff Messages → All Conversations: every chat between two people of the team, read as a record (the admin
 * cannot write in them). Chats on the left; the chat on the right as the apps show it — photos, videos, voice
 * messages, PDFs, locations, and the ticks (sent / delivered / read); the two people and the files on the far right.
 */

const TYPES: { key: PairType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "staff-volunteer", label: "Staff ↔ Volunteer" },
  { key: "staff-staff", label: "Staff ↔ Staff" },
  { key: "volunteer-volunteer", label: "Volunteer ↔ Volunteer" },
];

type SortKey = "latest" | "waiting" | "unread" | "busiest";

/** Chats per "Load more" */
const PAGE_SIZE = 50;
type ChatFilter = "all" | "media" | "document" | "voice" | "location";
const CHAT_FILTERS: { key: ChatFilter; label: string; icon: typeof ImageIcon }[] = [
  { key: "all", label: "All", icon: MessagesSquare },
  { key: "media", label: "Photos & videos", icon: ImageIcon },
  { key: "document", label: "Documents", icon: FileText },
  { key: "voice", label: "Voice", icon: Mic },
  { key: "location", label: "Locations", icon: MapPin },
];

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, "0")}`;

/** The two people of a chat, staff first, so "Staff: … / Volunteer: …" always reads the same way */
const staffFirst = (people: TeamPerson[]) => [...people].sort((x, y) => Number(x.role !== "staff") - Number(y.role !== "staff"));

/** One person of a chat, named with what they are: Staff or Volunteer */
function RoleName({ p, light = false }: { p: TeamPerson; light?: boolean }) {
  return (
    <span className="flex min-w-0 max-w-full items-center gap-[6px]">
      {/* sized by its word (VOLUNTEER is the longest), never squeezed, so the label never runs into the name */}
      <span
        className={`inline-flex min-w-[64px] shrink-0 items-center justify-center whitespace-nowrap rounded-[4px] border px-[5px] py-[1px] text-[7px] font-bold uppercase leading-[11px] tracking-[0.02em] ${
          light ? "border-white/30 bg-white/20 text-white" : ROLE_STYLE[p.role].badge
        }`}
      >
        {ROLE_STYLE[p.role].label}
      </span>
      <span className={`min-w-0 flex-1 truncate ${light ? "text-[10px] font-bold text-white" : rowText}`}>{p.name}</span>
    </span>
  );
}

export default function TeamConversationsPage() {
  return (
    <Suspense fallback={<div className={`p-[20px] ${mutedText}`}>Loading…</div>}>
      <Conversations />
    </Suspense>
  );
}

function Conversations() {
  const router = useRouter();
  const params = useSearchParams();
  const [range, setRange] = useState<DateRange>({ key: "all" });
  const [type, setType] = useState<PairType | "all">((params.get("type") as PairType) || "all");
  const [unreadOnly, setUnreadOnly] = useState(params.get("unread") === "1");
  const [search, setSearch] = useState(params.get("q") || "");
  const [sort, setSort] = useState<SortKey>((params.get("sort") as SortKey) || "latest");
  const [reload, setReload] = useState(0);

  // The search goes to the server a moment after typing stops
  const [query, setQuery] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);
  // 50 chats at first; "Load more" adds 50 at a time (same search, filters and order, done on the server)
  const [pages, setPages] = useState(1);
  const filterKey = `${JSON.stringify(range)}|${type}|${query}|${sort}|${unreadOnly}|${reload}`;
  const [pagesFor, setPagesFor] = useState(filterKey);
  if (pagesFor !== filterKey) {
    setPagesFor(filterKey);
    setPages(1);
  }
  const {
    data: pageData,
    source,
    error,
    loading: listLoading,
  } = useTeamData(
    `${filterKey}|${pages}`,
    () => teamMessagesApi.conversationsPage({ ...resolveRange(range), pairType: type, search: query, sort, unread: unreadOnly, page: 1, limit: PAGE_SIZE * pages }),
    { items: [], total: 0, page: 1, limit: PAGE_SIZE, hasMore: false } as ConversationPage,
    "Could not load the conversations."
  );
  const list = pageData.items;
  const visible = list;
  const selectedId = params.get("id");

  // A chat opened from a link (a case, a flag, the overview) that is not on the loaded pages
  const inList = list.find((c) => c.id === selectedId) ?? null;
  const { data: openedRow } = useTeamData(
    `row|${selectedId}|${JSON.stringify(range)}|${inList ? "in" : "out"}`,
    () => (selectedId && !inList ? teamMessagesApi.conversationRow(selectedId, resolveRange(range)) : Promise.resolve({ data: null, source: "live" as const })),
    null as TeamConversation | null
  );
  const selected = inList ?? (openedRow?.id === selectedId ? openedRow : null);
  const live = useLive(source);
  // Chats with a new message since the page opened (live)
  const fresh = useMemo(() => new Set(live.events.filter((e) => e.type === "message").map((e) => (e.type === "message" ? e.conversationId : ""))), [live.events]);
  const open = (id: string | null) => {
    const q = new URLSearchParams(params.toString());
    if (id) q.set("id", id);
    else q.delete("id");
    router.replace(`/team-messages/conversations?${q.toString()}`, { scroll: false });
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white px-[16px] pb-[14px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={MessagesSquare}
        title={
          <span className="flex items-center gap-[10px]">
            All Conversations <SourceChip source={source} /> <LiveIndicator source={source} />
          </span>
        }
        sub="Every chat between staff and volunteers in the mobile apps — read-only record"
      >
        <DateRangeFilter value={range} onChange={setRange} />
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${listLoading ? "animate-spin" : ""}`} />
        </button>
      </PageHeader>

      {source === "sample" && <SampleDataBanner />}
      {error && (
        <div className="mb-[12px]">
          <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      <div className="grid min-h-[620px] flex-1 gap-[12px] lg:grid-cols-[330px_1fr] 2xl:grid-cols-[330px_1fr_280px]">
        {/* ── Chat list ── */}
        <section className={`${panel} ${selected ? "hidden lg:flex" : "flex"}`} style={ringShadow}>
          <div className="space-y-[8px] border-b border-[#e8e5df] bg-[#fafafa] p-[10px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[13px] w-[13px] -translate-y-1/2 text-[#94a3b8]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, message or Case ID…" className={searchInput} />
            </div>
            <div className="flex flex-wrap gap-[4px]">
              {TYPES.map((tp) => (
                <button
                  key={tp.key}
                  type="button"
                  onClick={() => setType(tp.key)}
                  className={`rounded-[5px] px-[8px] py-[3px] text-[8px] font-semibold transition ${
                    type === tp.key ? "bg-[#0A2B5E] text-white shadow-sm" : "border border-[#e8e5df] bg-white text-[#334155] hover:border-[#134698]/40"
                  }`}
                >
                  {tp.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setUnreadOnly((u) => !u)}
                className={`inline-flex items-center gap-[4px] rounded-[5px] px-[8px] py-[3px] text-[8px] font-semibold transition ${
                  unreadOnly ? "bg-[#c62828] text-white shadow-sm" : "border border-[#e8e5df] bg-white text-[#334155] hover:border-[#c62828]/40"
                }`}
              >
                <BellDot className="h-[10px] w-[10px]" /> Unread
              </button>
            </div>
            <div className="flex items-center justify-between gap-[6px]">
              <p className={mutedText}>
                {listLoading && !list.length
                  ? "Loading…"
                  : `${pageData.total} conversation${pageData.total === 1 ? "" : "s"}${pageData.total > list.length ? ` · showing ${list.length}` : ""}`}
              </p>
              <label className={`flex items-center gap-[4px] ${mutedText}`}>
                <ArrowDownUp className="h-[10px] w-[10px]" />
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="rounded-[4px] border border-[#e8e5df] bg-white px-[4px] py-[1px] text-[7.5px] font-semibold text-[#334155] outline-none"
                >
                  <option value="latest">Latest first</option>
                  <option value="waiting">Waiting longest</option>
                  <option value="unread">Unread first</option>
                  <option value="busiest">Most messages</option>
                </select>
              </label>
            </div>
          </div>
          <div className={`min-h-0 flex-1 divide-y divide-[#f0f0ec] overflow-y-auto transition-opacity ${listLoading && list.length ? "opacity-50" : ""}`}>
            {visible.map((c) => {
              const [a, b] = c.participants;
              const active = c.id === selectedId;
              const sender = c.participants.find((p) => p.id === c.lastMessage?.senderId);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => open(c.id)}
                  className={`flex w-full items-start gap-[10px] px-[10px] py-[10px] text-left transition ${
                    active ? "bg-[#eef3fb] shadow-[inset_3px_0_0_#fd6e15]" : "hover:bg-slate-50"
                  }`}
                >
                  <span className="relative mt-[2px] h-[38px] w-[42px] shrink-0">
                    <span className="absolute left-0 top-0">
                      <PersonAvatar person={a} size={28} />
                    </span>
                    <span className="absolute bottom-0 right-0">
                      <PersonAvatar person={b} size={28} />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-[6px]">
                      <span className="min-w-0 flex-1 space-y-[2px]">
                        {staffFirst(c.participants).map((p) => (
                          <RoleName key={p.id} p={p} />
                        ))}
                      </span>
                      <span className={`shrink-0 ${mutedText}`}>{timeAgo(c.lastMessageAt)}</span>
                    </span>
                    <span className={`mt-[4px] block truncate text-[8px] ${c.unreadCount ? "font-semibold text-[#19274a]" : "text-[#64748b]"}`}>
                      {sender && <span className="font-semibold">{sender.name.split(" ")[0]}: </span>}
                      {previewOf(c.lastMessage)}
                    </span>
                    <span className="mt-[5px] flex flex-wrap items-center gap-[4px]">
                      <span className={`${badge} ${c.pairType === "staff-volunteer" ? BADGE.orange : c.pairType === "staff-staff" ? BADGE.navy : BADGE.green}`}>
                        {PAIR_LABEL[c.pairType]}
                      </span>
                      {c.caseNos?.[0] && <span className={`${badge} ${BADGE.grey}`}>{c.caseNos[0]}</span>}
                      {c.unreadCount > 0 && <span className={`${badge} ${BADGE.red}`}>{c.unreadCount} unread</span>}
                      {c.awaitingReply && <WaitingBadge since={c.awaitingReply.since} />}
                      {fresh.has(c.id) && !active && (
                        <span className={`${badge} ${BADGE.orange}`}>
                          <span className="h-[6px] w-[6px] animate-pulse rounded-full bg-[#fd6e15]" /> New
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
            {listLoading && list.length === 0 && <SkeletonRows rows={7} />}
            {pageData.hasMore && (
              <div className="p-[10px]">
                <button type="button" onClick={() => setPages((n) => n + 1)} disabled={listLoading} className={`w-full justify-center ${outlineBtn}`}>
                  {listLoading ? "Loading…" : `Load more (${pageData.total - list.length} more)`}
                </button>
              </div>
            )}
            {!listLoading && visible.length === 0 && <p className={`px-[14px] py-[24px] text-center ${mutedText}`}>No conversations match.</p>}
          </div>
        </section>

        {/* ── The chat ── */}
        {selected ? (
          <ChatPanel key={selected.id} chat={selected} onBack={() => open(null)} />
        ) : (
          <section className={`${panel} hidden items-center justify-center lg:flex`} style={ringShadow}>
            <div className="max-w-[300px] text-center">
              <span className="mx-auto grid h-[54px] w-[54px] place-items-center rounded-full bg-[#eef3fb] text-[#0A2B5E]">
                <MessagesSquare className="h-[24px] w-[24px]" />
              </span>
              <p className="mt-[12px] text-[11px] font-bold text-[#0A2B5E]">Select a conversation</p>
              <p className={`mt-[4px] ${mutedText}`}>Pick a chat on the left to read it, with its photos, videos, voice messages and documents.</p>
            </div>
          </section>
        )}

        {/* ── People & files of the chat (wide screens) ── */}
        {selected && <ChatInfo chat={selected} />}
      </div>
      <LiveToasts toasts={live.toasts} onDismiss={live.dismiss} onOpen={(id) => open(id)} />
    </div>
  );
}

function ChatPanel({ chat, onBack }: { chat: TeamConversation; onBack: () => void }) {
  const [reload, setReload] = useState(0);
  const { data: messages, error, loading } = useTeamData(`${chat.id}|${reload}`, () => teamMessagesApi.messages(chat.id), [] as TeamMessage[], "Could not load this chat.");
  const scroller = useRef<HTMLDivElement>(null);
  const [a, b] = chat.participants;
  const byId = (id: string) => chat.participants.find((p) => p.id === id);
  const { data: transcripts } = useTeamData(`${chat.id}|t`, () => teamExtrasApi.transcripts(chat.id), [] as VoiceTranscript[]);
  const { data: flags } = useTeamData(`${chat.id}|f`, () => teamExtrasApi.flagsOf(chat.id), [] as FlaggedMessage[]);
  const textOf = useMemo(() => new Map(transcripts.map((t) => [t.messageId, t])), [transcripts]);
  const flagOf = useMemo(() => new Map(flags.map((f) => [f.message.id, f])), [flags]);
  // Flagged messages are part of the chat: shown in place, in time order
  const all = useMemo(() => {
    const ids = new Set(messages.map((m) => m.id));
    return [...messages, ...flags.map((f) => f.message).filter((m) => !ids.has(m.id))].sort((x, y) => x.createdAt.localeCompare(y.createdAt));
  }, [messages, flags]);
  // Opening a chat is written to the audit log (who read what, when)
  useEffect(() => {
    teamExtrasApi.logAccess("viewed_chat", `${a.name} ↔ ${b.name}`, `/team-messages/conversations?id=${chat.id}`);
  }, [chat.id, a.name, b.name]);
  const [show, setShow] = useState<ChatFilter>("all");
  const [find, setFind] = useState("");
  const [viewing, setViewing] = useState<{ url: string; name: string; kind: "photo" | "video"; caption?: string } | null>(null);
  const counts = useMemo(() => {
    const c: Record<ChatFilter, number> = { all: all.length, media: 0, document: 0, voice: 0, location: 0 };
    all.forEach((m) => {
      const k = mediaKind(m);
      if (k === "photo" || k === "video") c.media += 1;
      else if (k !== "text") c[k] += 1;
    });
    return c;
  }, [all]);
  const needle = find.trim().toLowerCase();
  const shownMessages = all.filter((m) => {
    const k = mediaKind(m);
    const kindOk = show === "all" || (show === "media" ? k === "photo" || k === "video" : k === show);
    // Voice messages are found by their text too
    const text = `${m.text ?? readableName(m.file?.name) ?? m.location?.title ?? ""} ${textOf.get(m.id)?.text ?? ""}`.toLowerCase();
    return kindOk && (!needle || text.includes(needle));
  });
  const openMedia = (m: TeamMessage) => {
    const k = mediaKind(m);
    if (!m.file?.url || (k !== "photo" && k !== "video")) return;
    setViewing({ url: m.file.url, name: readableName(m.file.name), kind: k, caption: `${byId(m.senderId)?.name ?? ""} · ${formatDateTime(m.createdAt)}` });
  };

  // Open at the newest message, like the apps
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages]);

  const exportCsv = () => {
    teamExtrasApi.logAccess("exported_chat", `${a.name} ↔ ${b.name}`, `/team-messages/conversations?id=${chat.id}`);
    downloadCsv(`chat-${a.name}-${b.name}`.replace(/\s+/g, "-").toLowerCase(), [
      ["Date & time", "From", "Role", "Type", "Message / file", "Status"],
      ...messages.map((m) => {
        const from = byId(m.senderId);
        const kind = mediaKind(m);
        return [
          formatDateTime(m.createdAt),
          from?.name ?? "",
          from ? ROLE_STYLE[from.role].label : "",
          MEDIA_LABEL[kind],
          m.text ?? (textOf.get(m.id) ? `${readableName(m.file?.name)} — "${textOf.get(m.id)!.text}"` : readableName(m.file?.name)) ?? m.location?.title ?? "",
          m.readBy.length > 1 ? "Read" : m.deliveredTo.length > 1 ? "Delivered" : "Sent",
        ];
      }),
    ]);
  };

  return (
    <section className={`${panel} min-h-[620px]`} style={ringShadow}>
      {/* Header: both people */}
      <div className="flex shrink-0 items-center gap-[10px] border-b border-[#e8e5df] bg-gradient-to-r from-[#0A2B5E] to-[#134698] px-[12px] py-[9px] text-white">
        <button type="button" onClick={onBack} aria-label="Back" className="grid h-[26px] w-[26px] place-items-center rounded-[6px] bg-white/10 lg:hidden">
          <ArrowLeft className="h-[13px] w-[13px]" />
        </button>
        <span className="flex -space-x-[9px]">
          <PersonAvatar person={a} size={34} />
          <PersonAvatar person={b} size={34} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="grid min-w-0 gap-y-[3px] sm:grid-cols-2 sm:gap-x-[14px]">
            {staffFirst(chat.participants).map((p) => (
              <RoleName key={p.id} p={p} light />
            ))}
          </div>
          <p className="mt-[2px] truncate text-[8px] font-medium text-white/75">
            {PAIR_LABEL[chat.pairType]} · {chat.messageCount} messages · {chat.fileCount} files · since {formatDateTime(chat.createdAt).split(",")[0]}
          </p>
        </div>
        <span className="hidden items-center gap-[4px] rounded-full bg-white/15 px-[8px] py-[2px] text-[8px] font-semibold ring-1 ring-white/25 sm:inline-flex">
          <Lock className="h-[10px] w-[10px]" /> Read-only
        </span>
        <button type="button" onClick={exportCsv} disabled={!messages.length} className={`${outlineBtn} !h-[28px] !border-white/30 !bg-white/10 !text-white hover:!bg-white/20`}>
          <Download className="h-[12px] w-[12px]" /> Export
        </button>
      </div>

      {/* Find in the chat, and show only one kind of message */}
      <div className="flex shrink-0 flex-wrap items-center gap-[6px] border-b border-[#e8e5df] bg-white px-[10px] py-[7px]">
        <div className="flex flex-wrap gap-[3px]">
          {CHAT_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setShow(f.key)}
              disabled={f.key !== "all" && counts[f.key] === 0}
              className={`inline-flex items-center gap-[4px] rounded-full px-[9px] py-[3px] text-[8px] font-semibold transition disabled:opacity-35 ${
                show === f.key ? "bg-[#0A2B5E] text-white shadow-sm" : "bg-[#f1f5f9] text-[#334155] hover:bg-[#e2e8f0]"
              }`}
            >
              <f.icon className="h-[10px] w-[10px]" /> {f.label}
              <span className={`rounded-full px-[4px] text-[7px] ${show === f.key ? "bg-white/20" : "bg-white"}`}>{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-[190px]">
          <Search className="pointer-events-none absolute left-[8px] top-1/2 h-[12px] w-[12px] -translate-y-1/2 text-[#94a3b8]" />
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find in this chat…" className={`${searchInput} !h-[26px] !pl-[25px]`} />
        </div>
      </div>
      {(chat.awaitingReply || chat.avgReplyMin !== undefined) && (
        <div className="flex shrink-0 flex-wrap items-center gap-[12px] border-b border-[#e8e5df] bg-[#fafafa] px-[12px] py-[5px] text-[8px] font-medium text-[#475569]">
          {chat.avgReplyMin !== undefined && (
            <span className="inline-flex items-center gap-[4px]">
              <Timer className="h-[11px] w-[11px] text-[#134698]" /> Usual reply time <b className="text-[#0A2B5E]">{duration(chat.avgReplyMin)}</b>
            </span>
          )}
          {chat.awaitingReply && (
            <span className="inline-flex items-center gap-[6px]">
              <b className="text-[#19274a]">{byId(chat.awaitingReply.personId)?.name}</b> has not answered yet
              <WaitingBadge since={chat.awaitingReply.since} />
            </span>
          )}
        </div>
      )}

      <SummaryCard conversationId={chat.id} />

      {/* Messages */}
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto bg-[#f4f6fb] px-[16px] py-[12px]" style={{ backgroundImage: "radial-gradient(#e3e8f2 1px, transparent 1px)", backgroundSize: "16px 16px" }}>
        {loading && messages.length === 0 && <BubbleSkeleton />}
        {error && <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />}
        {!loading && !error && all.length === 0 && <p className={`py-[30px] text-center ${mutedText}`}>No messages in this chat.</p>}
        {!loading && all.length > 0 && shownMessages.length === 0 && <p className={`py-[30px] text-center ${mutedText}`}>Nothing matches in this chat.</p>}
        {shownMessages.map((m, i) => {
          const day = dayLabel(m.createdAt);
          const showDay = i === 0 || day !== dayLabel(shownMessages[i - 1].createdAt);
          const from = byId(m.senderId);
          // Person A on the left, person B on the right — the admin is in neither seat
          const right = m.senderId === b.id;
          const flag = flagOf.get(m.id);
          return (
            <div key={m.id}>
              {showDay && (
                <div className="my-[10px] flex justify-center">
                  <span className="rounded-[6px] bg-white px-[10px] py-[3px] text-[8px] font-semibold text-[#475569] shadow-xs ring-1 ring-[#e2e8f0]">{day}</span>
                </div>
              )}
              <div className={`mb-[6px] flex items-end gap-[6px] ${right ? "flex-row-reverse" : ""}`}>
                {from && <PersonAvatar person={from} size={24} ring={false} />}
                <div
                  className={`max-w-[72%] rounded-[10px] px-[9px] pb-[5px] pt-[6px] shadow-[0_1px_1.5px_rgba(15,23,42,0.12)] ${
                    right ? "rounded-br-[3px] bg-[#e3edff]" : "rounded-bl-[3px] bg-white"
                  } ${flag && flag.status !== "dismissed" ? "ring-2 ring-[#ef4444]/70" : ""}`}
                >
                  {flag && <FlagNote flag={flag} />}
                  {from && (
                    <p className={`mb-[3px] flex min-w-0 items-center gap-[5px] text-[7.5px] font-bold ${ROLE_STYLE[from.role].text}`}>
                      <span className="min-w-0 truncate">{from.name}</span>
                      <span className={`shrink-0 whitespace-nowrap rounded-[3px] border px-[4px] text-[6.5px] uppercase leading-[10px] ${ROLE_STYLE[from.role].badge}`}>
                        {ROLE_STYLE[from.role].label}
                      </span>
                    </p>
                  )}
                  <MessageBody m={m} find={needle} onOpen={() => openMedia(m)} transcript={textOf.get(m.id)} />
                  <p className="mt-[3px] flex items-center justify-end gap-[3px] text-[7px] font-medium text-[#64748b]">
                    {formatTime(m.createdAt)}
                    <Ticks m={m} />
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center justify-center gap-[6px] border-t border-[#e8e5df] bg-[#fafafa] px-[12px] py-[8px] text-[8px] font-medium text-[#64748b]">
        <Lock className="h-[11px] w-[11px]" /> Admins can read this chat but cannot send messages in it.
      </div>
      <Lightbox item={viewing} onClose={() => setViewing(null)} />
    </section>
  );
}

/** One message's content, as the apps draw it */
function MessageBody({ m, find, onOpen, transcript }: { m: TeamMessage; find: string; onOpen: () => void; transcript?: VoiceTranscript }) {
  if (m.removedAt) return <p className="text-[8.5px] italic text-[#94a3b8]">This file was removed by the sender</p>;
  const kind = mediaKind(m);
  const name = readableName(m.file?.name);

  if (kind === "text")
    return (
      <p className="whitespace-pre-wrap break-words text-[9px] leading-[1.45] text-[#1e293b]">
        <Highlight text={m.text ?? ""} find={find} />
      </p>
    );

  if (kind === "location" && m.location)
    return (
      <a href={m.location.url} target="_blank" rel="noreferrer" className="block w-[220px] overflow-hidden rounded-[7px] border border-[#e2e8f0] bg-white">
        <span className="grid h-[70px] place-items-center bg-[linear-gradient(135deg,#dff3e6,#e3edff)]">
          <MapPin className="h-[22px] w-[22px] text-[#c62828]" />
        </span>
        <span className="block px-[8px] py-[6px]">
          <span className={`block truncate ${rowText}`}>{m.location.title}</span>
          <span className={`block truncate ${mutedText}`}>{m.location.subtitle}</span>
          <span className="mt-[2px] inline-flex items-center gap-[3px] text-[8px] font-bold text-[#134698]">
            View on map <ExternalLink className="h-[9px] w-[9px]" />
          </span>
        </span>
      </a>
    );

  if (kind === "photo")
    return m.file?.url ? (
      <button type="button" onClick={onOpen} className="block cursor-zoom-in" aria-label={`Open ${name}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.file.url} alt={name} className="max-h-[240px] w-[240px] rounded-[7px] object-cover transition hover:brightness-95" />
      </button>
    ) : (
      <MediaPlaceholder icon={ImageIcon} label="Photo" name={name} />
    );

  if (kind === "video")
    return m.file?.url ? (
      <div className="relative">
        <video src={m.file.url} controls preload="metadata" className="max-h-[240px] w-[260px] rounded-[7px] bg-black" />
        <button type="button" onClick={onOpen} className="absolute right-[6px] top-[6px] rounded-full bg-black/50 p-[5px] text-white hover:bg-black/70" aria-label="Full screen">
          <Maximize2 className="h-[11px] w-[11px]" />
        </button>
      </div>
    ) : (
      <MediaPlaceholder icon={Video} label={`Video${m.file?.size ? ` · ${fileSize(m.file.size)}` : ""}`} name={name} play />
    );

  if (kind === "voice") {
    const secs = voiceSeconds(m.file?.name);
    const player = m.file?.url ? (
      <audio src={m.file.url} controls preload="metadata" className="h-[34px] w-[240px]" />
    ) : (
      <div className="flex w-[230px] items-center gap-[8px] py-[2px]">
        <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-[#23714a] text-white">
          <Play className="ml-[2px] h-[13px] w-[13px] fill-white" />
        </span>
        <span className="flex h-[20px] flex-1 items-center gap-[2px]">
          {Array.from({ length: 26 }, (_, i) => (
            <span key={i} className="w-[3px] rounded-full bg-[#23714a]/50" style={{ height: `${30 + ((i * 37) % 70)}%` }} />
          ))}
        </span>
        <span className="flex items-center gap-[2px] text-[8px] font-semibold text-[#23714a]">
          <Mic className="h-[10px] w-[10px]" /> {clock(secs)}
        </span>
      </div>
    );
    return (
      <div className="w-[250px]">
        {player}
        {transcript && <TranscriptBox t={transcript} find={find} />}
      </div>
    );
  }

  // Document
  const ext = (name.split(".").pop() || "file").slice(0, 4).toUpperCase();
  return (
    <a
      href={m.file?.url || undefined}
      target="_blank"
      rel="noreferrer"
      className="flex w-[250px] items-center gap-[9px] rounded-[7px] border border-[#e2e8f0] bg-[#f8fafc] p-[8px] transition hover:border-[#134698]/40"
    >
      <span className="grid h-[34px] w-[30px] shrink-0 place-items-center rounded-[4px] bg-[#c62828] text-[7px] font-bold text-white">{ext}</span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate ${rowText}`}>{name}</span>
        <span className={mutedText}>
          {ext} {m.file?.size ? `· ${fileSize(m.file.size)}` : ""}
        </span>
      </span>
      <Download className="h-[13px] w-[13px] shrink-0 text-[#64748b]" />
    </a>
  );
}

function MediaPlaceholder({ icon: Icon, label, name, play }: { icon: typeof ImageIcon; label: string; name: string; play?: boolean }) {
  return (
    <div className="relative grid h-[150px] w-[230px] place-items-center overflow-hidden rounded-[7px] bg-gradient-to-br from-[#1f2c3a] to-[#3b4d63] text-white">
      {play ? (
        <span className="grid h-[42px] w-[42px] place-items-center rounded-full bg-black/40 ring-1 ring-white/40">
          <Play className="ml-[3px] h-[18px] w-[18px] fill-white" />
        </span>
      ) : (
        <Icon className="h-[30px] w-[30px] opacity-70" />
      )}
      <span className="absolute bottom-[6px] left-[8px] right-[8px] truncate text-[7.5px] font-semibold text-white/85">
        {label} · {name}
      </span>
    </div>
  );
}

/** ✓ sent, ✓✓ grey delivered, ✓✓ blue read — as in the apps */
function Ticks({ m }: { m: TeamMessage }) {
  const read = m.readBy.some((id) => id !== m.senderId);
  const delivered = m.deliveredTo.some((id) => id !== m.senderId);
  if (read) return <CheckCheck className="h-[12px] w-[12px] text-[#2563eb]" aria-label="Read" />;
  if (delivered) return <CheckCheck className="h-[12px] w-[12px] text-[#94a3b8]" aria-label="Delivered" />;
  return <Check className="h-[12px] w-[12px] text-[#94a3b8]" aria-label="Sent" />;
}

/** The two people, the cases and the files of the open chat */
function ChatInfo({ chat }: { chat: TeamConversation }) {
  const { data: all } = useTeamData(chat.id, () => teamMessagesApi.messages(chat.id), [] as TeamMessage[]);
  const files = all.filter((m) => m.file && !m.removedAt);

  return (
    <aside className="hidden min-h-0 flex-col gap-[12px] 2xl:flex">
      {chat.participants.map((p) => (
        <PersonCard key={p.id} p={p} />
      ))}
      {!!chat.caseNos?.length && (
        <section className={`${panel} p-[10px]`} style={ringShadow}>
          <p className="mb-[6px] text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">Cases</p>
          <div className="flex flex-wrap gap-[4px]">
            {chat.caseNos.map((n) => (
              <Link key={n} href={`/cases?search=${encodeURIComponent(n)}`} className={`${badge} ${BADGE.navy} hover:underline`}>
                {n}
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className={`${panel} min-h-0 flex-1`} style={ringShadow}>
        <div className="flex items-center justify-between border-b border-[#e8e5df] bg-[#fafafa] px-[10px] py-[7px]">
          <p className="flex items-center gap-[5px] text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">
            <FolderOpen className="h-[12px] w-[12px]" /> Shared in this chat
          </p>
          <span className={mutedText}>{files.length}</span>
        </div>
        <div className="min-h-0 flex-1 divide-y divide-[#f0f0ec] overflow-y-auto">
          {files.map((m) => {
            const kind = mediaKind(m);
            const { icon: Icon, tone } = MEDIA_STYLE[kind];
            return (
              <div key={m.id} className="flex items-center gap-[8px] px-[10px] py-[7px]">
                <span className={`grid h-[24px] w-[24px] shrink-0 place-items-center rounded-[6px] border ${tone}`}>
                  <Icon className="h-[11px] w-[11px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[8px] font-semibold text-[#19274a]`}>
                    {kind === "voice" ? `Voice message · ${clock(voiceSeconds(m.file?.name))}` : readableName(m.file?.name)}
                  </span>
                  <span className={mutedText}>{formatDateTime(m.createdAt)}</span>
                </span>
              </div>
            );
          })}
          {files.length === 0 && <p className={`px-[10px] py-[14px] ${mutedText}`}>No files in this chat.</p>}
        </div>
        <Link href="/team-messages/documents" className="flex items-center justify-center gap-[4px] border-t border-[#e8e5df] py-[7px] text-[8px] font-bold text-[#e85a05] hover:underline">
          <FileText className="h-[11px] w-[11px]" /> All shared documents
        </Link>
      </section>
    </aside>
  );
}

function PersonCard({ p }: { p: TeamPerson }) {
  return (
    <section className={`${panel} p-[10px]`} style={ringShadow}>
      <div className="flex items-center gap-[10px]">
        <PersonAvatar person={p} size={40} />
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[10px] font-bold text-[#0A2B5E]`}>{p.name}</p>
          <p className={`truncate ${mutedText}`}>{[p.designation, p.department].filter(Boolean).join(" · ")}</p>
        </div>
        <RoleBadge role={p.role} />
      </div>
      <div className="mt-[8px] flex items-center justify-between gap-[6px] border-t border-[#f0f0ec] pt-[7px]">
        <span className={`flex items-center gap-[5px] text-[8px] font-semibold ${p.online ? "text-[#15803d]" : "text-[#64748b]"}`}>
          <span className={`h-[7px] w-[7px] rounded-full ${p.online ? "bg-[#22c55e]" : "bg-[#cbd5e1]"}`} />
          {presenceLabel(p, timeAgo)}
        </span>
        {p.phone && (
          <a href={`tel:${p.phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-[3px] text-[8px] font-semibold text-[#134698] hover:underline">
            <Phone className="h-[10px] w-[10px]" /> {p.phone}
          </a>
        )}
      </div>
    </section>
  );
}

/** The words found by "Find in this chat", marked */
function Highlight({ text, find }: { text: string; find: string }) {
  if (!find) return <>{text}</>;
  const parts = text.split(new RegExp(`(${find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === find ? (
          <mark key={i} className="rounded-[2px] bg-[#fde68a] px-[1px] text-inherit">
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}

/** Grey bubbles while the chat loads */
function BubbleSkeleton() {
  return (
    <div className="space-y-[10px] py-[6px]">
      {[62, 40, 55, 30, 48, 36].map((w, i) => (
        <div key={i} className={`flex items-end gap-[6px] ${i % 2 ? "flex-row-reverse" : ""}`}>
          <Skeleton className="h-[24px] w-[24px] !rounded-full" />
          <Skeleton className={`h-[38px] !rounded-[10px] ${i % 2 ? "!bg-[#dfe7f7]" : "!bg-white"}`} />
          <span style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}

const LANG_LABEL: Record<VoiceTranscript["lang"], string> = { hi: "Hindi", en: "English", hinglish: "Hindi + English" };

/** The voice message as text (speech-to-text), under the player; can be folded away */
function TranscriptBox({ t, find }: { t: VoiceTranscript; find: string }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mt-[5px] rounded-[6px] border border-[#d7eadc] bg-[#f3faf5] px-[7px] py-[5px]">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-[4px] text-[7px] font-bold uppercase tracking-wide text-[#23714a]">
        <Languages className="h-[10px] w-[10px]" /> Voice to text · {LANG_LABEL[t.lang]}
        <span className="ml-auto font-semibold normal-case tracking-normal text-[#64748b]">{Math.round(t.confidence * 100)}% sure</span>
        <ChevronDown className={`h-[10px] w-[10px] transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <p className="mt-[3px] text-[8.5px] italic leading-[1.45] text-[#1e293b]">
          “<Highlight text={t.text} find={find} />”
        </p>
      )}
    </div>
  );
}

/** Red note on a flagged message: why, and its review status */
function FlagNote({ flag }: { flag: FlaggedMessage }) {
  const tone = flag.status === "open" ? BADGE.red : flag.status === "reviewed" ? BADGE.amber : BADGE.grey;
  return (
    <Link href="/team-messages/flags" className={`mb-[4px] ${badge} ${tone} hover:underline`} title={flag.note || "Open in Flagged Messages"}>
      <ShieldAlert className="h-[10px] w-[10px]" /> {FLAG_LABEL[flag.reason]} · {flag.status === "open" ? "Needs review" : flag.status === "reviewed" ? "Reviewed" : "Dismissed"}
    </Link>
  );
}

/** AI summary of the chat: two or three lines, the key facts and what is still pending */
function SummaryCard({ conversationId }: { conversationId: string }) {
  const { data, loading, source } = useTeamData(`${conversationId}|s`, () => teamExtrasApi.summary(conversationId), null as ChatSummary | null);
  const [open, setOpen] = useState(true);
  if (loading && !data) return <div className="border-b border-[#e8e5df] bg-white px-[12px] py-[8px]"><Skeleton className="h-[34px] w-full" /></div>;
  if (!data?.text) return null;
  return (
    <div className="shrink-0 border-b border-[#e8e5df] bg-gradient-to-r from-[#fff8f1] via-white to-[#f3f7ff] px-[12px] py-[8px]">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-[6px] text-left">
        <span className="grid h-[20px] w-[20px] place-items-center rounded-[6px] bg-gradient-to-br from-[#fd6e15] to-[#e85a05] text-white shadow-sm">
          <Sparkles className="h-[11px] w-[11px]" />
        </span>
        <span className="text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">AI Summary</span>
        {source === "sample" && <span className={`${badge} ${BADGE.amber}`}>Sample</span>}
        <span className={`ml-auto ${mutedText}`}>updated {timeAgo(data.updatedAt)}</span>
        <ChevronDown className={`h-[12px] w-[12px] text-[#64748b] transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-[6px] space-y-[6px] pl-[26px]">
          <p className="text-[9px] leading-[1.5] text-[#1e293b]">{data.text}</p>
          {data.points.length > 0 && (
            <div className="flex flex-wrap gap-[5px]">
              {data.points.map((p) => (
                <span key={p.label} className="rounded-[5px] border border-[#e2e8f0] bg-white px-[7px] py-[2px] text-[8px] text-[#334155]">
                  <span className="font-semibold text-[#64748b]">{p.label}:</span> <b className="text-[#0A2B5E]">{p.value}</b>
                </span>
              ))}
            </div>
          )}
          {data.pending.length > 0 && (
            <ul className="space-y-[2px]">
              {data.pending.map((t) => (
                <li key={t} className="flex items-center gap-[5px] text-[8px] font-medium text-[#b45309]">
                  <CircleDot className="h-[9px] w-[9px]" /> {t}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
