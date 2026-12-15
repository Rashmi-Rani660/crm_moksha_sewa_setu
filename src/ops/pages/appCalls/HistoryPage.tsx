"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "@/ops/OpsLink";
import { useRouter, useSearchParams } from "@/ops/opsNavigation";
import {
  ArrowDownUp,
  ArrowLeft,
  Copy,
  Download,
  Hash,
  Headphones,
  History,
  ListTree,
  Lock,
  MessagesSquare,
  Phone,
  PhoneCall,
  RefreshCw,
  Search,
  Smartphone,
  X,
} from "lucide-react";
import { BADGE, PageHeader, badge, iconBtn, mutedText, outlineBtn, panel, ringShadow, rowText, searchInput } from "@/ops/components/chatbot/chatbotTheme";
import DateRangeFilter, { rangeFileTag, rangeLabel, resolveRange, type DateRange } from "@/ops/components/chatbot/DateRangeFilter";
import { dayLabel, downloadCsv, formatDateTime, formatTime, timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, PersonAvatar, ROLE_STYLE, SkeletonRows, SourceChip, presenceLabel, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { PAIR_LABEL, type PairType, type TeamPerson } from "@/ops/lib/teamMessagesApi";
import {
  CallLength,
  CallParties,
  CallTimeline,
  CallsSampleBanner,
  DirectionIcon,
  OUTCOME_STYLE,
  OutcomeBadge,
  OutcomeIcon,
  Pagination,
  RecordingBadge,
  RecordingPlayer,
  RoleLegend,
  RolePill,
  usePaging,
} from "@/ops/components/teamCalls/teamCallsUi";
import {
  OUTCOME_LABEL,
  STATUS_LABEL,
  clock,
  endReasonLabel,
  outcomeOf,
  secondsBetween,
  teamCallsApi,
  type AdminTeamCall,
  type CallOutcome,
  type CallPage,
  type CallSort,
} from "@/ops/lib/teamCallsApi";

/*
 * Moksha Sewa Calls → Call History: every audio call between two people of the team, read as a record (the admin
 * cannot place, join or end a call). Calls on the left; the open call in the middle — who called whom, each step with
 * its time, how it ended, the talk time and the recording; the two people and their other calls on the right.
 */

const TYPES: { key: PairType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "staff-volunteer", label: "Staff ↔ Volunteer" },
  { key: "staff-staff", label: "Staff ↔ Staff" },
  { key: "volunteer-volunteer", label: "Volunteer ↔ Volunteer" },
];

type OutcomeFilter = CallOutcome | "not_answered" | "all";
const OUTCOMES: { key: OutcomeFilter; label: string }[] = [
  { key: "all", label: "All calls" },
  { key: "completed", label: "Answered" },
  { key: "not_answered", label: "Not answered" },
  { key: "declined", label: "Declined" },
  { key: "failed", label: "Failed" },
  { key: "ongoing", label: "On call" },
];

/** Most rows one CSV export asks the server for */
const EXPORT_MAX = 5000;

export default function TeamCallHistoryPage() {
  return (
    <Suspense fallback={<div className={`p-[20px] ${mutedText}`}>Loading…</div>}>
      <CallHistory />
    </Suspense>
  );
}

function CallHistory() {
  const router = useRouter();
  const params = useSearchParams();
  const [range, setRange] = useState<DateRange>({ key: "all" });
  const [type, setType] = useState<PairType | "all">((params.get("type") as PairType) || "all");
  const [outcome, setOutcome] = useState<OutcomeFilter>((params.get("outcome") as OutcomeFilter) || "all");
  const [recorded, setRecorded] = useState(params.get("recorded") === "1");
  const [sort, setSort] = useState<CallSort>((params.get("sort") as CallSort) || "latest");
  const [search, setSearch] = useState(params.get("q") || "");
  const [reload, setReload] = useState(0);
  const personId = params.get("person") || "";

  // The search goes to the server a moment after typing stops
  const [query, setQuery] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  // One page at a time from the server (10 by default); back to page 1 when the search, filters or dates change
  const filterKey = `${JSON.stringify(range)}|${type}|${outcome}|${recorded}|${sort}|${query}|${personId}`;
  const paging = usePaging(filterKey);
  const listQuery = { ...resolveRange(range), pairType: type, outcome, recorded, sort, search: query, personId: personId || undefined };
  const {
    data: pageData,
    source,
    error,
    loading,
  } = useTeamData(
    `${filterKey}|${reload}|${paging.page}|${paging.limit}`,
    () => teamCallsApi.list({ ...listQuery, page: paging.page, limit: paging.limit }),
    { items: [], total: 0, page: 1, limit: paging.limit, hasMore: false } as CallPage,
    "Could not load the call history."
  );
  const list = pageData.items;
  const selectedId = params.get("id");
  const { clamp } = paging;
  // Calls removed since (or a shorter list): stay inside the last page
  useEffect(() => {
    if (!loading) clamp(pageData.total);
  }, [loading, pageData.total, clamp]);
  // A new page starts at its top
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [paging.page, paging.limit]);

  // A call opened from a link (overview, a person) that is not on the loaded pages
  const inList = list.find((c) => c.id === selectedId) ?? null;
  const { data: openedCall } = useTeamData(
    `call|${selectedId}|${inList ? "in" : "out"}`,
    () => (selectedId && !inList ? teamCallsApi.call(selectedId) : Promise.resolve({ data: null, source: "live" as const })),
    null as AdminTeamCall | null,
    "Could not load this call."
  );
  const selected = inList ?? (openedCall?.id === selectedId ? openedCall : null);
  const filteredPerson = personId ? list.flatMap((c) => [c.caller, c.receiver]).find((p) => p.id === personId) : undefined;

  const setParam = (key: string, value: string | null) => {
    const q = new URLSearchParams(params.toString());
    if (value) q.set(key, value);
    else q.delete(key);
    router.replace(`/team-calls/history?${q.toString()}`, { scroll: false });
  };
  const open = (id: string | null) => setParam("id", id);

  const [exporting, setExporting] = useState(false);
  const exportCsv = async () => {
    setExporting(true);
    let rows: AdminTeamCall[] = list;
    try {
      rows = (await teamCallsApi.list({ ...listQuery, page: 1, limit: Math.min(EXPORT_MAX, Math.max(1, pageData.total)) })).data.items;
    } catch {
      // The page on screen is still worth exporting
    } finally {
      setExporting(false);
    }
    downloadCsv(
      `call-history-${rangeFileTag(range)}.csv`,
      [
        ["Date & time", "Caller", "Caller role", "Receiver", "Receiver role", "Type", "Status", "Ended because", "Talk time", "Rang for (sec)", "Recording", "Call ID"],
        ...rows.map((c) => [
          formatDateTime(c.initiatedAt),
          c.caller.name,
          ROLE_STYLE[c.caller.role].label,
          c.receiver.name,
          ROLE_STYLE[c.receiver.role].label,
          PAIR_LABEL[c.pairType],
          OUTCOME_LABEL[outcomeOf(c)],
          endReasonLabel(c.endReason),
          c.durationSec ? clock(c.durationSec) : "",
          c.answeredAt ? Math.round(secondsBetween(c.ringingAt ?? c.initiatedAt, c.answeredAt) ?? 0) : "",
          c.recording?.status ?? "",
          c.id,
        ]),
      ],
      { title: "Moksha Sewa — Staff & Volunteer Call History", period: rangeLabel(range) }
    );
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white px-[16px] pb-[14px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={ListTree}
        title={
          <span className="flex items-center gap-[10px]">
            Call History <SourceChip source={source} />
          </span>
        }
        sub="Every audio call between staff and volunteers in the mobile apps — read-only record"
      >
        <DateRangeFilter value={range} onChange={setRange} />
        <button type="button" onClick={exportCsv} disabled={!list.length || exporting} className={outlineBtn} title="All calls that match the filters">
          <Download className="h-[12px] w-[12px]" /> {exporting ? "Exporting…" : "Export"}
        </button>
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${loading ? "animate-spin" : ""}`} />
        </button>
      </PageHeader>

      {source === "sample" && <CallsSampleBanner />}
      {error && (
        <div className="mb-[12px]">
          <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      <div className="grid min-h-[620px] flex-1 gap-[12px] lg:grid-cols-[370px_minmax(0,1fr)] 2xl:grid-cols-[370px_minmax(0,1fr)_280px]">
        {/* ── Call list ── */}
        <section className={`${panel} ${selected ? "hidden lg:flex" : "flex"}`} style={ringShadow}>
          <div className="space-y-[8px] border-b border-[#e8e5df] bg-[#fafafa] p-[10px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[13px] w-[13px] -translate-y-1/2 text-[#94a3b8]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone or call ID…" className={searchInput} />
            </div>
            <div className="flex flex-wrap gap-[4px]">
              {OUTCOMES.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => setOutcome(o.key)}
                  className={`rounded-[5px] px-[8px] py-[3px] text-[8px] font-semibold transition ${
                    outcome === o.key ? "bg-[#fd6e15] text-white shadow-sm" : "border border-[#e8e5df] bg-white text-[#334155] hover:border-[#fd6e15]/40"
                  }`}
                >
                  {o.label}
                </button>
              ))}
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
                onClick={() => setRecorded((r) => !r)}
                className={`inline-flex items-center gap-[4px] rounded-[5px] px-[8px] py-[3px] text-[8px] font-semibold transition ${
                  recorded ? "bg-[#134698] text-white shadow-sm" : "border border-[#e8e5df] bg-white text-[#334155] hover:border-[#134698]/40"
                }`}
              >
                <Headphones className="h-[10px] w-[10px]" /> Recorded
              </button>
            </div>
            {personId && (
              <div className="flex items-center gap-[6px] rounded-[6px] border border-[#c9d6ec] bg-[#eef3fb] px-[8px] py-[4px]">
                <span className={`min-w-0 flex-1 truncate ${rowText}`}>
                  Calls of <b>{filteredPerson?.name ?? "this person"}</b>
                </span>
                <button type="button" onClick={() => setParam("person", null)} aria-label="Clear person filter" className="text-[#64748b] hover:text-[#c62828]">
                  <X className="h-[12px] w-[12px]" />
                </button>
              </div>
            )}
            <div className="flex items-center justify-between gap-[6px]">
              <RoleLegend />
              <label className={`flex items-center gap-[4px] ${mutedText}`}>
                <ArrowDownUp className="h-[10px] w-[10px]" />
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as CallSort)}
                  className="rounded-[4px] border border-[#e8e5df] bg-white px-[4px] py-[1px] text-[7.5px] font-semibold text-[#334155] outline-none"
                >
                  <option value="latest">Latest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="longest">Longest talk</option>
                </select>
              </label>
            </div>
          </div>

          <div ref={scroller} className={`relative min-h-0 flex-1 overflow-y-auto transition-opacity duration-150 ${loading && list.length ? "opacity-55" : ""}`} aria-busy={loading}>
            {list.map((c, i) => {
              const day = dayLabel(c.initiatedAt);
              const showDay = sort !== "longest" && (i === 0 || day !== dayLabel(list[i - 1].initiatedAt));
              const active = c.id === selectedId;
              return (
                <div key={c.id}>
                  {showDay && (
                    <p className="sticky top-0 z-[1] border-b border-[#f0f0ec] bg-white/95 px-[12px] py-[4px] text-[7.5px] font-bold uppercase tracking-wide text-[#64748b] backdrop-blur">
                      {day}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => open(c.id)}
                    className={`flex w-full items-start gap-[10px] border-b border-[#f0f0ec] px-[12px] py-[10px] text-left transition ${
                      active ? "bg-[#eef3fb] shadow-[inset_3px_0_0_#fd6e15]" : "hover:bg-slate-50"
                    }`}
                  >
                    <span className="pt-[2px]">
                      <OutcomeIcon call={c} size={30} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-[8px]">
                        <span className="min-w-0 flex-1">
                          <CallParties call={c} />
                        </span>
                        <span className={`shrink-0 pt-[2px] ${mutedText}`}>{formatTime(c.initiatedAt)}</span>
                      </span>
                      <span className="mt-[7px] flex flex-wrap items-center gap-[4px]">
                        <OutcomeBadge call={c} />
                        {(c.durationSec > 0 || c.status === "accepted") && (
                          <span className={`${badge} ${BADGE.navy}`} title="Talk time">
                            <CallLength call={c} />
                          </span>
                        )}
                        {c.recording?.status === "ready" && (
                          <span className={`${badge} ${BADGE.blue}`} title="Recorded">
                            <Headphones className="h-[9px] w-[9px]" /> Rec
                          </span>
                        )}
                        <span className={`ml-auto ${mutedText}`}>{PAIR_LABEL[c.pairType]}</span>
                      </span>
                    </span>
                  </button>
                </div>
              );
            })}
            {loading && list.length === 0 && <SkeletonRows rows={paging.limit > 10 ? 10 : paging.limit} />}
            {!loading && list.length === 0 && <p className={`px-[14px] py-[24px] text-center ${mutedText}`}>No calls match.</p>}
          </div>
          <Pagination
            compact
            page={paging.page}
            limit={paging.limit}
            total={pageData.total}
            noun={pageData.total === 1 ? "call" : "calls"}
            loading={loading && list.length > 0}
            onPage={paging.setPage}
            onLimit={paging.setLimit}
          />
        </section>

        {/* ── The call ── */}
        {selected ? (
          <CallPanel key={selected.id} call={selected} onBack={() => open(null)} onOpen={open} />
        ) : (
          <section className={`${panel} hidden items-center justify-center lg:flex`} style={ringShadow}>
            <div className="max-w-[300px] text-center">
              <span className="mx-auto grid h-[54px] w-[54px] place-items-center rounded-full bg-[#eef3fb] text-[#0A2B5E]">
                <PhoneCall className="h-[24px] w-[24px]" />
              </span>
              <p className="mt-[12px] text-[11px] font-bold text-[#0A2B5E]">Select a call</p>
              <p className={`mt-[4px] ${mutedText}`}>Pick a call on the left to see who called whom, how it went, how long they talked and its recording.</p>
            </div>
          </section>
        )}

        {/* ── The two people (wide screens) ── */}
        {selected && <CallInfo call={selected} />}
      </div>
    </div>
  );
}

function CallPanel({ call, onBack, onOpen }: { call: AdminTeamCall; onBack: () => void; onOpen: (id: string) => void }) {
  const o = outcomeOf(call);
  const ring = call.answeredAt ? secondsBetween(call.ringingAt ?? call.initiatedAt, call.answeredAt) : secondsBetween(call.ringingAt, call.endedAt);
  const [copied, setCopied] = useState(false);
  const copyId = () => {
    navigator.clipboard?.writeText(call.id).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  // Other calls between the same two people
  const { data: between, loading } = useTeamData(
    `between|${call.id}`,
    async () => {
      const r = await teamCallsApi.list({ personId: call.caller.id, peerId: call.receiver.id, limit: 12 });
      return { ...r, data: r.data.items.filter((c) => c.id !== call.id) };
    },
    [] as AdminTeamCall[]
  );

  const facts: { label: string; value: ReactNode }[] = [
    { label: "Status", value: <OutcomeBadge call={call} /> },
    { label: "Talk time", value: <CallLength call={call} className="text-[13px] font-bold text-[#0A2B5E]" /> },
    { label: o === "completed" || call.answeredAt ? "Rang for" : "Rang for (no answer)", value: ring !== undefined ? `${Math.round(ring)} sec` : "—" },
    { label: "Ended because", value: o === "ongoing" ? "Still going on" : endReasonLabel(call.endReason) },
  ];

  return (
    <section className={`${panel} min-h-[620px]`} style={ringShadow}>
      {/* Header: caller → receiver */}
      <div className="flex shrink-0 items-center gap-[10px] border-b border-[#e8e5df] bg-gradient-to-r from-[#0A2B5E] to-[#134698] px-[12px] py-[9px] text-white">
        <button type="button" onClick={onBack} aria-label="Back" className="grid h-[26px] w-[26px] place-items-center rounded-[6px] bg-white/10 lg:hidden">
          <ArrowLeft className="h-[13px] w-[13px]" />
        </button>
        <span className="flex -space-x-[9px]">
          <PersonAvatar person={call.caller} size={34} />
          <PersonAvatar person={call.receiver} size={34} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-[6px] text-[10px] font-bold">
            <span className="truncate">{call.caller.name}</span>
            <PhoneCall className="h-[11px] w-[11px] shrink-0 text-[#fdba8c]" />
            <span className="truncate">{call.receiver.name}</span>
          </p>
          <p className="mt-[2px] truncate text-[8px] font-medium text-white/75">
            {ROLE_STYLE[call.caller.role].label} → {ROLE_STYLE[call.receiver.role].label} · {PAIR_LABEL[call.pairType]} · {formatDateTime(call.initiatedAt)}
          </p>
        </div>
        <span className="hidden items-center gap-[4px] rounded-full bg-white/15 px-[8px] py-[2px] text-[8px] font-semibold ring-1 ring-white/25 sm:inline-flex">
          <Lock className="h-[10px] w-[10px]" /> Read-only
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-[12px] overflow-y-auto bg-[#f7f9fc] p-[12px]">
        {/* Who called whom */}
        <div className="grid items-stretch gap-[10px] md:grid-cols-[1fr_auto_1fr]">
          <SideCard person={call.caller} label="Caller" device={call.callerDevice} />
          <div className="flex flex-col items-center justify-center gap-[4px] px-[4px]">
            <OutcomeIcon call={call} size={40} />
            <span className="text-[7.5px] font-bold uppercase tracking-wide" style={{ color: OUTCOME_STYLE[o].color }}>
              {STATUS_LABEL[call.status]}
            </span>
          </div>
          <SideCard person={call.receiver} label="Receiver" device={call.receiverDevice} />
        </div>

        {/* Key facts */}
        <div className="grid grid-cols-2 gap-[8px] xl:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="min-w-0 rounded-[8px] border border-[#e8e5df] bg-white px-[10px] py-[8px]" style={ringShadow}>
              <p className="text-[7px] font-bold uppercase tracking-wide text-[#64748b]">{f.label}</p>
              <div className={`mt-[3px] truncate ${rowText}`}>{f.value}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-[12px] xl:grid-cols-[1fr_1fr]">
          {/* Timeline */}
          <div className="rounded-[8px] border border-[#e8e5df] bg-white p-[12px]" style={ringShadow}>
            <p className="mb-[10px] flex items-center gap-[5px] text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">
              <History className="h-[12px] w-[12px]" /> Call timeline
            </p>
            <CallTimeline call={call} />
          </div>

          <div className="space-y-[12px]">
            {/* Recording */}
            <div className="rounded-[8px] border border-[#e8e5df] bg-white p-[12px]" style={ringShadow}>
              <div className="mb-[8px] flex items-center justify-between gap-[6px]">
                <p className="flex items-center gap-[5px] text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">
                  <Headphones className="h-[12px] w-[12px]" /> Call recording
                </p>
                {call.recording && <RecordingBadge rec={call.recording} />}
              </div>
              <RecordingPlayer call={call} />
              {call.recording?.status === "ready" && call.recording.expiresAt && (
                <p className={`mt-[6px] ${mutedText}`}>Kept until {formatDateTime(call.recording.expiresAt).split(",")[0]}, then deleted automatically.</p>
              )}
            </div>

            {/* Call details */}
            <div className="rounded-[8px] border border-[#e8e5df] bg-white p-[12px]" style={ringShadow}>
              <p className="mb-[8px] flex items-center gap-[5px] text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">
                <Hash className="h-[12px] w-[12px]" /> Details
              </p>
              <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-[8px] gap-y-[5px] text-[8px]">
                <dt className="font-semibold text-[#64748b]">Call ID</dt>
                <dd className="flex min-w-0 items-center gap-[4px]">
                  <code className="truncate font-mono text-[7.5px] text-[#19274a]">{call.id}</code>
                  <button type="button" onClick={copyId} aria-label="Copy call ID" className="shrink-0 text-[#94a3b8] hover:text-[#134698]">
                    <Copy className="h-[10px] w-[10px]" />
                  </button>
                  {copied && <span className="text-[7px] font-bold text-[#23714a]">Copied</span>}
                </dd>
                <dt className="font-semibold text-[#64748b]">Placed</dt>
                <dd className="text-[#19274a]">{formatDateTime(call.initiatedAt)}</dd>
                <dt className="font-semibold text-[#64748b]">Ended</dt>
                <dd className="text-[#19274a]">{call.endedAt ? formatDateTime(call.endedAt) : "—"}</dd>
                <dt className="font-semibold text-[#64748b]">Server status</dt>
                <dd>
                  <code className="rounded-[3px] bg-[#f1f5f9] px-[4px] font-mono text-[7.5px] text-[#334155]">{call.status}</code>
                  {call.endReason && <code className="ml-[4px] rounded-[3px] bg-[#f1f5f9] px-[4px] font-mono text-[7.5px] text-[#334155]">{call.endReason}</code>}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        {/* Other calls between them */}
        <div className="rounded-[8px] border border-[#e8e5df] bg-white" style={ringShadow}>
          <div className="flex items-center justify-between border-b border-[#e8e5df] bg-[#fafafa] px-[12px] py-[7px]">
            <p className="flex items-center gap-[5px] text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">
              <PhoneCall className="h-[12px] w-[12px]" /> Other calls between them
            </p>
            <span className={mutedText}>{loading ? "…" : between.length}</span>
          </div>
          <div className="divide-y divide-[#f0f0ec]">
            {between.slice(0, 6).map((c) => (
              <button key={c.id} type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-[9px] px-[12px] py-[7px] text-left transition hover:bg-slate-50">
                <OutcomeIcon call={c} size={24} />
                <span className="min-w-0 flex-1">
                  <span className={`flex min-w-0 items-center gap-[4px] ${rowText}`}>
                    <span className="truncate">{c.caller.name.split(" ")[0]}</span> <DirectionIcon className="h-[9px] w-[9px] shrink-0" />
                    <span className="truncate">{c.receiver.name.split(" ")[0]}</span>
                  </span>
                  <span className={mutedText}>{formatDateTime(c.initiatedAt)}</span>
                </span>
                <OutcomeBadge call={c} />
                <span className={`w-[44px] text-right ${rowText}`}>
                  <CallLength call={c} />
                </span>
              </button>
            ))}
            {loading && between.length === 0 && <SkeletonRows rows={2} />}
            {!loading && between.length === 0 && <p className={`px-[12px] py-[12px] ${mutedText}`}>No other calls between these two.</p>}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-center gap-[6px] border-t border-[#e8e5df] bg-[#fafafa] px-[12px] py-[8px] text-[8px] font-medium text-[#64748b]">
        <Lock className="h-[11px] w-[11px]" /> Admins can see the call record and play its recording, but cannot place, join or end calls.
      </div>
    </section>
  );
}

/** Caller / receiver card inside the open call */
function SideCard({ person, label, device }: { person: TeamPerson; label: string; device?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-[10px] rounded-[8px] border border-[#e8e5df] bg-white px-[10px] py-[9px]" style={ringShadow}>
      <PersonAvatar person={person} size={38} />
      <div className="min-w-0 flex-1">
        <p className="text-[7px] font-bold uppercase tracking-wide text-[#e85a05]">{label}</p>
        <p className="truncate text-[10px] font-bold text-[#0A2B5E]">{person.name}</p>
        <p className={`truncate ${mutedText}`}>{[person.designation, person.department].filter(Boolean).join(" · ")}</p>
        {device && (
          <p className={`mt-[2px] flex items-center gap-[3px] truncate ${mutedText}`}>
            <Smartphone className="h-[9px] w-[9px] shrink-0" /> {device}
          </p>
        )}
      </div>
      <RolePill role={person.role} />
    </div>
  );
}

/** The two people of the open call, with links to their calls and their chat */
function CallInfo({ call }: { call: AdminTeamCall }) {
  return (
    <aside className="hidden min-h-0 flex-col gap-[12px] 2xl:flex">
      {[call.caller, call.receiver].map((p) => (
        <PersonCard key={p.id} p={p} />
      ))}
      <section className={`${panel} p-[10px]`} style={ringShadow}>
        <p className="mb-[6px] text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">Quick links</p>
        <div className="flex flex-col gap-[6px]">
          <Link href={`/team-messages/conversations?q=${encodeURIComponent(call.receiver.name)}`} className="flex items-center gap-[6px] text-[8px] font-semibold text-[#134698] hover:underline">
            <MessagesSquare className="h-[11px] w-[11px]" /> Their chat in Moksha Sewa Chat
          </Link>
          <Link href="/team-calls/recordings" className="flex items-center gap-[6px] text-[8px] font-semibold text-[#134698] hover:underline">
            <Headphones className="h-[11px] w-[11px]" /> All call recordings
          </Link>
        </div>
      </section>
      <section className={`${panel} p-[10px]`} style={ringShadow}>
        <p className="mb-[4px] text-[8.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">What the statuses mean</p>
        <ul className="space-y-[4px]">
          {(["completed", "missed", "declined", "cancelled", "busy", "unreachable", "failed"] as CallOutcome[]).map((k) => (
            <li key={k} className="flex items-start gap-[6px]">
              <span className="mt-[3px] h-[6px] w-[6px] shrink-0 rounded-full" style={{ background: OUTCOME_STYLE[k].color }} />
              <span className="text-[7.5px] leading-[1.4] text-[#475569]">
                <b className="text-[#19274a]">{OUTCOME_LABEL[k]}</b> — {OUTCOME_HINT_SHORT[k]}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

const OUTCOME_HINT_SHORT: Partial<Record<CallOutcome, string>> = {
  completed: "picked up and talked",
  missed: "rang, nobody picked up",
  declined: "receiver pressed decline",
  cancelled: "caller hung up before an answer",
  busy: "receiver was on another call",
  unreachable: "receiver's phone was offline",
  failed: "audio could not connect",
};

function PersonCard({ p }: { p: TeamPerson }) {
  return (
    <section className={`${panel} p-[10px]`} style={ringShadow}>
      <div className="flex items-center gap-[10px]">
        <PersonAvatar person={p} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] font-bold text-[#0A2B5E]">{p.name}</p>
          <p className={`truncate ${mutedText}`}>{[p.designation, p.department].filter(Boolean).join(" · ")}</p>
        </div>
        <RolePill role={p.role} />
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
      <Link href={`/team-calls/history?person=${p.id}`} className="mt-[7px] flex items-center justify-center gap-[4px] rounded-[5px] border border-[#e8e5df] py-[4px] text-[8px] font-bold text-[#e85a05] transition hover:border-[#fd6e15]">
        <PhoneCall className="h-[10px] w-[10px]" /> All calls of {p.name.split(" ")[0]}
      </Link>
    </section>
  );
}
