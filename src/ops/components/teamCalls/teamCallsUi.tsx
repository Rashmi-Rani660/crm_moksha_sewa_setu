"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  FlaskConical,
  Hourglass,
  Loader2,
  Lock,
  PhoneCall,
  PhoneForwarded,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  Play,
  Radio,
  Unplug,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { BADGE, badge, mutedText, rowText } from "@/ops/components/chatbot/chatbotTheme";
import { errorMessage } from "@/ops/lib/errorMessage";
import { fileSize, type TeamPerson, type TeamRole } from "@/ops/lib/teamMessagesApi";
import { PersonAvatar, ROLE_STYLE } from "@/ops/components/teamMessages/teamMessagesUi";
import {
  OUTCOME_HINT,
  OUTCOME_LABEL,
  RECORDING_LABEL,
  clock,
  endReasonLabel,
  outcomeOf,
  secondsBetween,
  teamCallsApi,
  type AdminTeamCall,
  type CallOutcome,
  type CallRecording,
} from "@/ops/lib/teamCallsApi";

/*
 * Pieces shared by the Moksha Sewa Calls pages (the mobile apps' in-app audio calls, read in the admin). Same look as
 * the Moksha Sewa Chat pages (components/teamMessages/teamMessagesUi) and the AI Chatbot theme: navy + orange.
 */

/** Icon, badge colours and solid colour of each outcome — the same on every page */
export const OUTCOME_STYLE: Record<CallOutcome, { icon: LucideIcon; badge: string; color: string; soft: string }> = {
  completed: { icon: CircleCheck, badge: BADGE.green, color: "#23714a", soft: "#e8f5e9" },
  ongoing: { icon: Radio, badge: BADGE.blue, color: "#1565c0", soft: "#e3f2fd" },
  missed: { icon: PhoneMissed, badge: BADGE.red, color: "#c62828", soft: "#ffebee" },
  declined: { icon: PhoneOff, badge: BADGE.orange, color: "#e85a05", soft: "#fff4ea" },
  cancelled: { icon: Ban, badge: BADGE.grey, color: "#64748b", soft: "#f1f5f9" },
  busy: { icon: Hourglass, badge: BADGE.amber, color: "#b45309", soft: "#fef3c7" },
  unreachable: { icon: WifiOff, badge: BADGE.grey, color: "#475569", soft: "#f1f5f9" },
  failed: { icon: Unplug, badge: BADGE.red, color: "#991b1b", soft: "#ffebee" },
};

export function OutcomeBadge({ call, outcome }: { call?: AdminTeamCall; outcome?: CallOutcome }) {
  const o = outcome ?? outcomeOf(call!);
  const { icon: Icon, badge: tone } = OUTCOME_STYLE[o];
  const label = o === "ongoing" && call?.status !== "accepted" ? "Ringing" : OUTCOME_LABEL[o];
  return (
    <span className={`${badge} ${tone}`} title={OUTCOME_HINT[o]}>
      {o === "ongoing" ? <span className="h-[6px] w-[6px] animate-pulse rounded-full bg-[#1565c0]" /> : <Icon className="h-[10px] w-[10px]" />} {label}
    </span>
  );
}

/** Round icon of a call's outcome, for lists */
export function OutcomeIcon({ call, size = 30 }: { call: AdminTeamCall; size?: number }) {
  const o = outcomeOf(call);
  const { icon: Icon, color, soft } = OUTCOME_STYLE[o];
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: soft, color }}>
      {o === "ongoing" && <span className="absolute inset-0 animate-ping rounded-full opacity-30" style={{ background: color }} />}
      <Icon style={{ width: size * 0.45, height: size * 0.45 }} />
    </span>
  );
}

/** "Caller → Receiver" arrow icon */
export const DirectionIcon = ({ className = "h-[11px] w-[11px]" }: { className?: string }) => <PhoneForwarded className={`${className} text-[#fd6e15]`} />;

/** Shown on every page while the backend's admin call endpoints do not exist yet */
export function CallsSampleBanner() {
  return (
    <div className="mb-[12px] flex items-start gap-[10px] rounded-[7px] border border-[#fde68a] bg-[#fffbeb] px-[12px] py-[8px]">
      <FlaskConical className="mt-[1px] h-[15px] w-[15px] shrink-0 text-[#b45309]" />
      <div className="min-w-0">
        <p className="text-[9px] font-bold text-[#92400e]">Sample data — preview of the design</p>
        <p className="text-[8px] font-medium leading-[1.5] text-[#a16207]">
          The backend does not have the admin call-history API yet (<code className="font-mono">/admin/team-calls/*</code>). These names and calls are made
          up. Real audio calls between staff and volunteers will show here as soon as the backend endpoints are added.
        </p>
      </div>
    </div>
  );
}

/** Talk time of a call going on now, counting up every second */
export function LiveTimer({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="font-mono tabular-nums">{clock((now - new Date(since).getTime()) / 1000)}</span>;
}

/** Talk time of a call: "4:12", a live timer while talking, or "—" when they never talked */
export function CallLength({ call, className = "" }: { call: AdminTeamCall; className?: string }) {
  if (call.status === "accepted" && call.connectedAt)
    return (
      <span className={`text-[#1565c0] ${className}`}>
        <LiveTimer since={call.connectedAt} />
      </span>
    );
  if (call.durationSec > 0) return <span className={`font-mono tabular-nums ${className}`}>{clock(call.durationSec)}</span>;
  return <span className={`text-[#94a3b8] ${className}`}>—</span>;
}

export function RecordingBadge({ rec }: { rec?: CallRecording }) {
  if (!rec) return <span className={mutedText}>—</span>;
  const tone = rec.status === "ready" ? BADGE.navy : rec.status === "processing" || rec.status === "pending" ? BADGE.amber : BADGE.grey;
  return (
    <span className={`${badge} ${tone}`} title={rec.error || RECORDING_LABEL[rec.status]}>
      {rec.status === "ready" ? (
        <Play className="h-[9px] w-[9px] fill-current" />
      ) : rec.status === "processing" || rec.status === "pending" ? (
        <Loader2 className="h-[9px] w-[9px] animate-spin" />
      ) : (
        <Ban className="h-[9px] w-[9px]" />
      )}
      {rec.status === "ready" ? `Recording ${clock(rec.durationSec)}` : RECORDING_LABEL[rec.status]}
    </span>
  );
}

/**
 * The call's recording: a play button that asks the backend for a short-lived link, then the audio player. With
 * sample data there is no audio, so a still waveform says so. Pending / failed / expired recordings say why.
 */
export function RecordingPlayer({ call, compact = false }: { call: AdminTeamCall; compact?: boolean }) {
  const rec = call.recording;
  const [state, setState] = useState<{ status: "idle" | "loading" | "ready" | "sample" | "error"; url?: string; error?: string }>({ status: "idle" });

  if (!rec)
    return (
      <p className={`flex items-center gap-[5px] ${mutedText}`}>
        <Lock className="h-[10px] w-[10px]" /> {call.connectedAt ? "This call was not recorded." : "Not recorded — the call never connected."}
      </p>
    );

  if (rec.status !== "ready")
    return (
      <div className="flex items-center gap-[8px] rounded-[7px] border border-dashed border-[#e2e8f0] bg-[#f8fafc] px-[10px] py-[8px]">
        <RecordingBadge rec={rec} />
        <span className={mutedText}>
          {rec.status === "expired"
            ? "Recordings are deleted after the keep time."
            : rec.status === "failed"
              ? rec.error || "The phones did not send a recording."
              : "Both phones upload their audio after the call; the server joins it into one file."}
        </span>
      </div>
    );

  const load = () => {
    setState({ status: "loading" });
    teamCallsApi
      .recordingLink(call.id)
      .then((r) => setState(r.data?.url ? { status: "ready", url: r.data.url } : { status: "sample" }))
      .catch((e) => setState({ status: "error", error: errorMessage(e) || "Could not open the recording." }));
  };

  if (state.status === "ready" && state.url) return <audio src={state.url} controls autoPlay preload="metadata" className={`h-[34px] ${compact ? "w-[220px]" : "w-full"}`} />;

  return (
    <div className={`flex items-center gap-[9px] rounded-[8px] border border-[#c9d6ec] bg-[#f5f8fd] px-[9px] py-[7px] ${compact ? "w-[250px]" : "w-full"}`}>
      <button
        type="button"
        onClick={load}
        disabled={state.status === "loading" || state.status === "sample"}
        aria-label="Play recording"
        className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-[#0A2B5E] text-white shadow-[0_3px_8px_rgba(10,43,94,0.3)] transition hover:bg-[#134698] disabled:opacity-60"
      >
        {state.status === "loading" ? <Loader2 className="h-[13px] w-[13px] animate-spin" /> : <Play className="ml-[2px] h-[13px] w-[13px] fill-white" />}
      </button>
      <span className="flex h-[22px] min-w-0 flex-1 items-center gap-[2px] overflow-hidden">
        {Array.from({ length: compact ? 22 : 40 }, (_, i) => (
          <span key={i} className="w-[3px] shrink-0 rounded-full bg-[#134698]/45" style={{ height: `${25 + ((i * 41 + call.durationSec) % 75)}%` }} />
        ))}
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-mono text-[8.5px] font-bold text-[#0A2B5E]">{clock(rec.durationSec)}</span>
        {rec.bytes ? <span className={`block ${mutedText}`}>{fileSize(rec.bytes)}</span> : null}
      </span>
      {(state.status === "sample" || state.status === "error") && (
        <span className={`basis-full text-[7.5px] font-medium ${state.status === "error" ? "text-[#c62828]" : "text-[#a16207]"}`}>
          {state.status === "error" ? state.error : "Sample data — there is no audio to play."}
        </span>
      )}
    </div>
  );
}

/** "4:12:09 pm": the steps of a call are seconds apart */
const timeWithSeconds = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });

/** The steps of a call, with their times: placed → ringing → answered → connected → ended */
export function CallTimeline({ call }: { call: AdminTeamCall }) {
  const o = outcomeOf(call);
  const endedBy = call.endedById === call.caller.id ? call.caller.name : call.endedById === call.receiver.id ? call.receiver.name : undefined;
  const steps: { label: string; at?: string; note?: string; tone: string; icon: LucideIcon }[] = [
    { label: "Call placed", at: call.initiatedAt, note: `by ${call.caller.name}`, tone: "#0A2B5E", icon: PhoneCall },
  ];
  if (call.ringingAt)
    steps.push({ label: "Ringing", at: call.ringingAt, note: `on ${call.receiver.name}'s phone`, tone: "#134698", icon: PhoneIncoming });
  if (call.answeredAt) {
    const ring = secondsBetween(call.ringingAt ?? call.initiatedAt, call.answeredAt);
    steps.push({ label: "Answered", at: call.answeredAt, note: ring !== undefined ? `after ${Math.round(ring)} sec of ringing` : undefined, tone: "#23714a", icon: CircleCheck });
  }
  if (call.connectedAt) steps.push({ label: "Audio connected", at: call.connectedAt, note: "talk time counts from here", tone: "#23714a", icon: Radio });
  if (call.endedAt)
    steps.push({
      label: o === "completed" ? "Call ended" : OUTCOME_LABEL[o],
      at: call.endedAt,
      note: [endReasonLabel(call.endReason), endedBy && !/hung up|declined|cancelled/i.test(endReasonLabel(call.endReason)) ? `by ${endedBy}` : ""].filter(Boolean).join(" · "),
      tone: OUTCOME_STYLE[o].color,
      icon: OUTCOME_STYLE[o].icon,
    });
  else if (o === "ongoing") steps.push({ label: call.status === "accepted" ? "Talking now" : "Ringing now", tone: "#1565c0", icon: Radio });

  return (
    <ol className="relative">
      {steps.map((s, i) => (
        <li key={s.label + i} className="relative flex gap-[10px] pb-[12px] last:pb-0">
          {i < steps.length - 1 && <span className="absolute left-[11px] top-[24px] h-[calc(100%-24px)] w-[2px] bg-[#e2e8f0]" />}
          <span className="relative z-[1] grid h-[24px] w-[24px] shrink-0 place-items-center rounded-full text-white" style={{ background: s.tone }}>
            <s.icon className="h-[11px] w-[11px]" />
          </span>
          <span className="min-w-0 flex-1 pt-[2px]">
            <span className="flex items-center justify-between gap-[8px]">
              <span className={rowText}>{s.label}</span>
              {s.at && <span className="shrink-0 font-mono text-[8px] font-semibold text-[#475569]">{timeWithSeconds(s.at)}</span>}
            </span>
            {s.note && <span className={`block ${mutedText}`}>{s.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

// ─── Staff / Volunteer ───────────────────────────────────────────────────────

/** "STAFF" (navy) or "VOLUNTEER" (green), the same width for both so names line up */
export function RolePill({ role }: { role: TeamRole }) {
  return (
    <span
      className={`inline-flex min-w-[82px] shrink-0 items-center justify-center gap-[4px] whitespace-nowrap rounded-[4px] border px-[6px] py-[1px] text-[7px] font-bold uppercase leading-[14px] tracking-[0.03em] ${ROLE_STYLE[role].badge}`}
      title={ROLE_STYLE[role].label}
    >
      <span className={`h-[6px] w-[6px] shrink-0 rounded-full ${ROLE_STYLE[role].dot}`} />
      {ROLE_STYLE[role].label}
    </span>
  );
}

/**
 * One side of a call on one line: an arrow (orange ↗ caller, blue ↙ receiver), Staff / Volunteer, the name; an avatar
 * when `avatar` is set.
 */
export function PartyLine({ person, side, avatar = false, sub }: { person: TeamPerson; side: "caller" | "receiver"; avatar?: boolean; sub?: string }) {
  const Arrow = side === "caller" ? ArrowUpRight : ArrowDownLeft;
  return (
    <span className="flex min-w-0 items-center gap-[6px]">
      <Arrow
        className={`h-[11px] w-[11px] shrink-0 ${side === "caller" ? "text-[#fd6e15]" : "text-[#134698]"}`}
        aria-label={side === "caller" ? "Caller" : "Receiver"}
      />
      {avatar && <PersonAvatar person={person} size={22} ring={false} />}
      <RolePill role={person.role} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate ${rowText}`} title={`${side === "caller" ? "Caller" : "Receiver"}: ${person.name}`}>
          {person.name}
        </span>
        {sub && <span className={`block truncate ${mutedText}`}>{sub}</span>}
      </span>
    </span>
  );
}

/** Caller and receiver, one under the other */
export function CallParties({ call, avatar = false, subs = false }: { call: AdminTeamCall; avatar?: boolean; subs?: boolean }) {
  return (
    <span className="flex min-w-0 flex-col gap-[4px]">
      <PartyLine person={call.caller} side="caller" avatar={avatar} sub={subs ? call.caller.designation : undefined} />
      <PartyLine person={call.receiver} side="receiver" avatar={avatar} sub={subs ? call.receiver.designation : undefined} />
    </span>
  );
}

/** Key of the arrows and colours used in the lists */
export function RoleLegend() {
  return (
    <span className={`flex flex-wrap items-center gap-x-[10px] gap-y-[3px] ${mutedText}`}>
      <span className="inline-flex items-center gap-[3px]">
        <ArrowUpRight className="h-[10px] w-[10px] text-[#fd6e15]" /> Caller
      </span>
      <span className="inline-flex items-center gap-[3px]">
        <ArrowDownLeft className="h-[10px] w-[10px] text-[#134698]" /> Receiver
      </span>
      <span className="inline-flex items-center gap-[4px]">
        <span className={`h-[7px] w-[7px] rounded-full ${ROLE_STYLE.staff.dot}`} /> Staff
      </span>
      <span className="inline-flex items-center gap-[4px]">
        <span className={`h-[7px] w-[7px] rounded-full ${ROLE_STYLE.volunteer.dot}`} /> Volunteer
      </span>
    </span>
  );
}

// ─── Pagination ──────────────────────────────────────────────────────────────

/** Records per page, and the choices offered */
export const PAGE_SIZE = 10;
export const PAGE_SIZES = [10, 20, 50];

/** The page numbers to show: 1 … 4 5 6 … 20 (first, last and `around` on each side of the current page) */
export function pageItems(page: number, pages: number, around = 1): (number | "gap")[] {
  if (pages <= 1) return [1];
  const want = new Set([1, pages]);
  for (let p = page - around; p <= page + around; p++) if (p >= 1 && p <= pages) want.add(p);
  // Near an end, fill up so the bar keeps its width (1 2 3 4 … 20, not 1 2 … 20)
  const span = around * 2 + 3;
  if (page <= span - 1) for (let p = 1; p <= Math.min(pages, span); p++) want.add(p);
  if (page >= pages - span + 2) for (let p = Math.max(1, pages - span + 1); p <= pages; p++) want.add(p);
  const sorted = [...want].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(p - sorted[i - 1] === 2 ? p - 1 : "gap");
    out.push(p);
  });
  return out;
}

export const pageCount = (total: number, limit: number) => Math.max(1, Math.ceil(total / limit));

/**
 * "Showing 11–20 of 456 calls", page numbers with Previous / Next, and how many rows a page has. `compact` stacks the
 * text over the buttons and shows fewer numbers, for narrow panels.
 */
export function Pagination({
  page,
  limit,
  total,
  noun = "records",
  loading = false,
  compact = false,
  onPage,
  onLimit,
}: {
  page: number;
  limit: number;
  total: number;
  noun?: string;
  loading?: boolean;
  compact?: boolean;
  onPage: (page: number) => void;
  onLimit?: (limit: number) => void;
}) {
  const pages = pageCount(total, limit);
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const go = (p: number) => {
    if (p >= 1 && p <= pages && p !== page) onPage(p);
  };
  const navBtn =
    "inline-flex h-[28px] items-center justify-center gap-[3px] rounded-[6px] border border-[#e8e5df] bg-white px-[8px] text-[8px] font-semibold text-[#334155] shadow-xs transition hover:border-[#fd6e15] hover:text-[#e85a05] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[#e8e5df] disabled:hover:text-[#334155]";

  return (
    <nav
      aria-label="Pagination"
      className={`flex shrink-0 items-center gap-[8px] border-t border-[#e8e5df] bg-[#fafafa] px-[12px] py-[8px] ${compact ? "flex-col" : "flex-wrap justify-between"}`}
    >
      <div className={`flex items-center gap-[8px] ${compact ? "w-full justify-between" : ""}`}>
        <p className="flex items-center gap-[5px] text-[8px] font-medium text-[#475569]" aria-live="polite">
          {loading && <Loader2 className="h-[11px] w-[11px] animate-spin text-[#134698]" />}
          {total === 0 ? (
            <>No {noun}</>
          ) : (
            <>
              Showing <b className="text-[#0A2B5E]">{from.toLocaleString("en-IN")}</b>–<b className="text-[#0A2B5E]">{to.toLocaleString("en-IN")}</b> of{" "}
              <b className="text-[#0A2B5E]">{total.toLocaleString("en-IN")}</b> {noun}
            </>
          )}
        </p>
        {onLimit && (
          <label className="flex items-center gap-[4px] text-[8px] font-medium text-[#64748b]">
            Per page
            <select
              value={limit}
              onChange={(e) => onLimit(Number(e.target.value))}
              className="h-[24px] rounded-[5px] border border-[#e8e5df] bg-white px-[4px] text-[8px] font-semibold text-[#334155] outline-none focus:border-[#134698]/40"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {pages > 1 && (
        <div className={`flex items-center gap-[4px] ${compact ? "w-full justify-center" : ""}`}>
          <button type="button" onClick={() => go(page - 1)} disabled={page <= 1} className={navBtn} aria-label="Previous page">
            <ChevronLeft className="h-[12px] w-[12px]" /> {!compact && "Previous"}
          </button>
          {pageItems(page, pages, compact ? 0 : 1).map((p, i) =>
            p === "gap" ? (
              <span key={`gap${i}`} className="grid h-[28px] w-[18px] place-items-center text-[8px] font-bold text-[#94a3b8]">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => go(p)}
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
                className={`grid h-[28px] min-w-[28px] place-items-center rounded-[6px] px-[6px] text-[8px] font-bold tabular-nums transition ${
                  p === page
                    ? "bg-[#0A2B5E] text-white shadow-[0_3px_8px_rgba(10,43,94,0.25)]"
                    : "border border-[#e8e5df] bg-white text-[#334155] hover:border-[#fd6e15] hover:text-[#e85a05]"
                }`}
              >
                {p}
              </button>
            )
          )}
          <button type="button" onClick={() => go(page + 1)} disabled={page >= pages} className={navBtn} aria-label="Next page">
            {!compact && "Next"} <ChevronRight className="h-[12px] w-[12px]" />
          </button>
        </div>
      )}
    </nav>
  );
}

/**
 * The current page of a list, back to 1 whenever `filterKey` changes (new search, filters, dates) and kept inside the
 * last page when the list gets shorter.
 */
export function usePaging(filterKey: string, initialLimit = PAGE_SIZE) {
  const [state, setState] = useState({ key: filterKey, page: 1, limit: initialLimit });
  if (state.key !== filterKey) setState((s) => ({ ...s, key: filterKey, page: 1 }));
  const page = state.key === filterKey ? state.page : 1;
  const setPage = useCallback((p: number) => setState((s) => ({ ...s, page: Math.max(1, p) })), []);
  const setLimit = useCallback((l: number) => setState((s) => ({ ...s, page: 1, limit: l })), []);
  /** When the total says this page no longer exists, move to the last one */
  const clamp = useCallback((total: number) => setState((s) => (total > 0 && s.page > pageCount(total, s.limit) ? { ...s, page: pageCount(total, s.limit) } : s)), []);
  return { page, limit: state.limit, setPage, setLimit, clamp };
}
