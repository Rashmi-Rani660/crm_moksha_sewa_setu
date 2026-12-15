"use client";

import { useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import { CheckCircle2, MessagesSquare, RefreshCw, ShieldAlert, ShieldCheck, ShieldX, XCircle } from "lucide-react";
import { BADGE, PageHeader, PanelHeader, actionBtn, badge, iconBtn, mutedText, panel, ringShadow, rowText } from "@/ops/components/chatbot/chatbotTheme";
import { formatDateTime, timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, PersonAvatar, RoleBadge, SampleDataBanner, SkeletonRows, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { FLAG_LABEL, teamExtrasApi, type FlagReason, type FlagStatus, type FlaggedMessage } from "@/ops/lib/teamMessagesExtras";
import { errorMessage } from "@/ops/lib/errorMessage";

/*
 * Volunteer-Staff Messages → Flagged Messages: messages the backend flags on their own — abusive words, rude or
 * harassing messages, personal data (Aadhaar, bank numbers) and spam — for an admin to review or dismiss, as the AI
 * Chatbot's Off-topic Alerts do for the website chat.
 */

const SEVERITY = {
  high: { label: "High", cls: BADGE.red },
  medium: { label: "Medium", cls: BADGE.amber },
  low: { label: "Low", cls: BADGE.grey },
} as const;

const STATUS_TABS: { key: FlagStatus | "all"; label: string }[] = [
  { key: "open", label: "Needs review" },
  { key: "reviewed", label: "Reviewed" },
  { key: "dismissed", label: "Dismissed" },
  { key: "all", label: "All" },
];

/** Shows the matched words masked (first letter, then dots) */
const mask = (text: string, words: string[]) =>
  words.reduce((t, w) => (w && !/^\*+$/.test(w) && /[a-z]/i.test(w) && w.length < 12 ? t.split(w).join(`${w[0]}${"•".repeat(Math.max(2, w.length - 1))}`) : t), text);

export default function TeamFlagsPage() {
  const [reload, setReload] = useState(0);
  const [status, setStatus] = useState<FlagStatus | "all">("open");
  const [reason, setReason] = useState<FlagReason | "all">("all");
  // Reviews done on this page, shown at once (the list reloads after)
  const [changed, setChanged] = useState<Record<string, FlaggedMessage>>({});
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");

  const { data, source, error, loading } = useTeamData(`${reload}`, () => teamExtrasApi.flags(), [] as FlaggedMessage[], "Could not load the flagged messages.");
  const flags = useMemo(() => data.map((f) => changed[f.id] ?? f), [data, changed]);
  const shown = flags
    .filter((f) => (status === "all" || f.status === status) && (reason === "all" || f.reason === reason))
    .sort((a, b) => b.flaggedAt.localeCompare(a.flaggedAt));
  const n = (fn: (f: FlaggedMessage) => boolean) => (loading && !flags.length ? "—" : String(flags.filter(fn).length));

  const review = async (f: FlaggedMessage, next: FlagStatus) => {
    setBusy(f.id);
    setActionError("");
    try {
      const r = await teamExtrasApi.reviewFlag(f.id, next, next === "dismissed" ? "Not a problem" : "Spoken to the person");
      setChanged((c) => ({ ...c, [f.id]: r.data }));
    } catch (e) {
      setActionError(errorMessage(e) || "Could not save the review.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={ShieldAlert}
        title={
          <span className="flex items-center gap-[10px]">
            Flagged Messages <SourceChip source={source} />
          </span>
        }
        sub="Abusive, rude or sensitive messages between staff and volunteers, flagged automatically"
      >
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${loading ? "animate-spin" : ""}`} />
        </button>
      </PageHeader>

      {source === "sample" && <SampleDataBanner />}
      {(error || actionError) && (
        <div className="mb-[12px]">
          <ErrorBox message={error || actionError} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-[10px] md:grid-cols-4">
        <StatCard title="Needs Review" value={n((f) => f.status === "open")} icon={ShieldAlert} tone="red" note="Waiting for an admin" onClick={() => setStatus("open")} active={status === "open"} />
        <StatCard title="High Severity" value={n((f) => f.severity === "high" && f.status === "open")} icon={ShieldX} tone="orange" note="Abusive words" onClick={() => setStatus("open")} />
        <StatCard title="Reviewed" value={n((f) => f.status === "reviewed")} icon={ShieldCheck} tone="green" note="Action taken" onClick={() => setStatus("reviewed")} active={status === "reviewed"} />
        <StatCard title="Dismissed" value={n((f) => f.status === "dismissed")} icon={XCircle} tone="navy" note="Not a problem" onClick={() => setStatus("dismissed")} active={status === "dismissed"} />
      </div>

      <section className={`mt-[14px] ${panel}`} style={ringShadow}>
        <PanelHeader icon={ShieldAlert} iconBg="bg-[#c62828]" title="Flags" sub={`${shown.length} shown`}>
          <div className="flex flex-wrap items-center gap-[6px]">
            <div className="flex gap-[2px] rounded-[6px] border border-[#e8e5df] bg-white p-[2px]">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setStatus(t.key)}
                  className={`rounded-[4px] px-[8px] py-[3px] text-[8px] font-semibold transition ${status === t.key ? "bg-[#0A2B5E] text-white" : "text-[#334155] hover:bg-slate-50"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as FlagReason | "all")}
              className="h-[28px] rounded-[6px] border border-[#e8e5df] bg-white px-[8px] text-[8px] font-semibold text-[#334155] outline-none"
            >
              <option value="all">Every reason</option>
              {(Object.keys(FLAG_LABEL) as FlagReason[]).map((r) => (
                <option key={r} value={r}>
                  {FLAG_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
        </PanelHeader>

        <div className="divide-y divide-[#f0f0ec]">
          {loading && !flags.length && <SkeletonRows rows={4} />}
          {shown.map((f) => {
            const from = f.conversation.participants.find((p) => p.id === f.message.senderId)!;
            const to = f.conversation.participants.find((p) => p.id !== from.id)!;
            return (
              <article key={f.id} className={`flex flex-col gap-[10px] px-[14px] py-[12px] lg:flex-row lg:items-start ${f.status === "open" ? "" : "opacity-75"}`}>
                <div className="flex min-w-0 flex-1 gap-[10px]">
                  <PersonAvatar person={from} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-[6px]">
                      <span className={rowText}>{from.name}</span>
                      <RoleBadge role={from.role} />
                      <span className={mutedText}>to {to.name}</span>
                      <span className={mutedText}>· {formatDateTime(f.flaggedAt)}</span>
                    </div>
                    <p className="mt-[6px] rounded-[8px] border border-[#fecaca] bg-[#fff5f5] px-[10px] py-[7px] text-[9px] leading-[1.5] text-[#1e293b]">
                      {mask(f.message.text ?? "", f.matched)}
                    </p>
                    <div className="mt-[6px] flex flex-wrap items-center gap-[5px]">
                      <span className={`${badge} ${BADGE.red}`}>
                        <ShieldAlert className="h-[10px] w-[10px]" /> {FLAG_LABEL[f.reason]}
                      </span>
                      <span className={`${badge} ${SEVERITY[f.severity].cls}`}>{SEVERITY[f.severity].label} severity</span>
                      {f.conversation.caseNos?.[0] && <span className={`${badge} ${BADGE.grey}`}>{f.conversation.caseNos[0]}</span>}
                      {f.status !== "open" && (
                        <span className={mutedText}>
                          {f.status === "reviewed" ? "Reviewed" : "Dismissed"} by {f.reviewedBy}
                          {f.note ? ` — “${f.note}”` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-[6px] lg:flex-col lg:items-end">
                  <span className={mutedText}>{timeAgo(f.flaggedAt)}</span>
                  <div className="flex gap-[5px]">
                    <Link href={`/team-messages/conversations?id=${f.conversation.id}`} className={actionBtn("blue")}>
                      <MessagesSquare className="h-[11px] w-[11px]" /> Open chat
                    </Link>
                    {f.status === "open" && (
                      <>
                        <button type="button" disabled={busy === f.id} onClick={() => review(f, "reviewed")} className={actionBtn("green")}>
                          <CheckCircle2 className="h-[11px] w-[11px]" /> Reviewed
                        </button>
                        <button type="button" disabled={busy === f.id} onClick={() => review(f, "dismissed")} className={actionBtn("red")}>
                          <XCircle className="h-[11px] w-[11px]" /> Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          {!loading && shown.length === 0 && (
            <div className="flex flex-col items-center gap-[6px] py-[34px] text-center">
              <span className="grid h-[40px] w-[40px] place-items-center rounded-full bg-[#e8f5e9] text-[#23714a]">
                <ShieldCheck className="h-[19px] w-[19px]" />
              </span>
              <p className={rowText}>Nothing here</p>
              <p className={mutedText}>No flagged messages in this list.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
