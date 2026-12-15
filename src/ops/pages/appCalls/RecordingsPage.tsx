"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/ops/OpsLink";
import { ArrowRight, Clock3, HardDrive, Headphones, Loader2, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { BADGE, PageHeader, PanelHeader, actionBtn, badge, iconBtn, mutedText, panel, ringShadow, rowText, searchInput, tbody, th, theadRow, tr } from "@/ops/components/chatbot/chatbotTheme";
import DateRangeFilter, { resolveRange, type DateRange } from "@/ops/components/chatbot/DateRangeFilter";
import { formatDateTime } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, SkeletonRows, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { PAIR_LABEL, fileSize, type PairType } from "@/ops/lib/teamMessagesApi";
import { CallParties, CallsSampleBanner, Pagination, RecordingBadge, RecordingPlayer, RoleLegend, usePaging } from "@/ops/components/teamCalls/teamCallsUi";
import { talkTime, teamCallsApi, type CallPage } from "@/ops/lib/teamCallsApi";

/*
 * Moksha Sewa Calls → Call Recordings: every answered call that was recorded (each phone records its own microphone,
 * the server joins the two into one file and deletes it after the keep time). Played here from a short-lived link.
 */

const TYPES: { key: PairType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "staff-volunteer", label: "Staff ↔ Volunteer" },
  { key: "staff-staff", label: "Staff ↔ Staff" },
  { key: "volunteer-volunteer", label: "Volunteer ↔ Volunteer" },
];

export default function TeamCallRecordingsPage() {
  const [range, setRange] = useState<DateRange>({ key: "30d" });
  const [type, setType] = useState<PairType | "all">("all");
  const [search, setSearch] = useState("");
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  // One page at a time from the server; back to page 1 when the search, type or dates change
  const filterKey = `${JSON.stringify(range)}|${type}|${query}`;
  const paging = usePaging(filterKey);
  const { data, source, error, loading } = useTeamData(
    `${filterKey}|${reload}|${paging.page}|${paging.limit}`,
    () => teamCallsApi.recordings({ ...resolveRange(range), pairType: type, search: query, page: paging.page, limit: paging.limit }),
    { items: [], total: 0, page: 1, limit: paging.limit, hasMore: false } as CallPage,
    "Could not load the call recordings."
  );
  const list = data.items;
  const { clamp } = paging;
  useEffect(() => {
    if (!loading) clamp(data.total);
  }, [loading, data.total, clamp]);
  // A new page starts at the top of the table
  const top = useRef<HTMLElement>(null);
  const shownPage = useRef(paging.page);
  useEffect(() => {
    if (shownPage.current === paging.page) return;
    shownPage.current = paging.page;
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [paging.page]);
  const ready = list.filter((c) => c.recording?.status === "ready");
  const preparing = list.filter((c) => c.recording?.status === "pending" || c.recording?.status === "processing");
  const seconds = ready.reduce((s, c) => s + (c.recording?.durationSec ?? 0), 0);
  const bytes = ready.reduce((s, c) => s + (c.recording?.bytes ?? 0), 0);
  const v = (n: number) => (loading && !list.length ? "—" : n.toLocaleString("en-IN"));

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={Headphones}
        title={
          <span className="flex items-center gap-[10px]">
            Call Recordings <SourceChip source={source} />
          </span>
        }
        sub="Recorded audio calls between staff and volunteers — play to review"
      >
        <DateRangeFilter value={range} onChange={setRange} />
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

      <div className="grid shrink-0 grid-cols-2 gap-[10px] lg:grid-cols-4">
        <StatCard title="Recorded Calls" value={v(data.total)} icon={Headphones} tone="navy" note="In the selected dates" />
        <StatCard title="Recorded Time" value={loading && !list.length ? "—" : talkTime(seconds)} icon={Clock3} tone="blue" note="Ready recordings on this page" />
        <StatCard title="Being Prepared" value={v(preparing.length)} icon={Loader2} tone="orange" note="On this page" />
        <StatCard title="Storage Used" value={loading && !list.length ? "—" : fileSize(bytes) || "0 KB"} icon={HardDrive} tone="green" note="Ready recordings on this page" />
      </div>

      <div className="mt-[12px] flex items-start gap-[8px] rounded-[7px] border border-[#c9d6ec] bg-[#f5f8fd] px-[12px] py-[7px]">
        <ShieldCheck className="mt-[1px] h-[13px] w-[13px] shrink-0 text-[#0A2B5E]" />
        <p className="text-[8px] font-medium leading-[1.5] text-[#334155]">
          Recordings are private: each play opens a short-lived link, and recordings are deleted automatically after the keep time set on the server.
        </p>
      </div>

      <section ref={top} className={`mt-[12px] min-w-0 scroll-mt-[8px] ${panel}`} style={ringShadow}>
        <PanelHeader icon={Headphones} title="Recordings" sub={`${data.total.toLocaleString("en-IN")} total`}>
          <div className="flex flex-wrap items-center gap-[6px]">
            <div className="flex flex-wrap gap-[3px]">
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
            </div>
            <div className="relative w-[220px]">
              <Search className="pointer-events-none absolute left-[8px] top-1/2 h-[12px] w-[12px] -translate-y-1/2 text-[#94a3b8]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or phone…" className={`${searchInput} !h-[28px] !pl-[25px]`} />
            </div>
          </div>
        </PanelHeader>
        <div className="border-b border-[#f0f0ec] px-[14px] py-[6px]">
          <RoleLegend />
        </div>
        <div className={`overflow-x-auto transition-opacity duration-150 ${loading && list.length ? "opacity-55" : ""}`} aria-busy={loading}>
          <table className="w-full min-w-[1040px] text-left">
            <thead>
              <tr className={theadRow}>
                <th className={th}>Caller / Receiver</th>
                <th className={th}>Type</th>
                <th className={th}>Call date</th>
                <th className={th}>Recording</th>
                <th className={th}>Play</th>
                <th className={th}>Kept until</th>
                <th className={`${th} text-right`}>Call</th>
              </tr>
            </thead>
            <tbody className={tbody}>
              {list.map((c) => (
                <tr key={c.id} className={tr}>
                  <td className="w-[300px] px-[12px] py-[9px]">
                    <CallParties call={c} />
                    <p className={`mt-[4px] pl-[17px] ${mutedText}`}>Talked {talkTime(c.durationSec)}</p>
                  </td>
                  <td className="px-[12px] py-[8px]">
                    <span className={`${badge} ${c.pairType === "staff-volunteer" ? BADGE.orange : c.pairType === "staff-staff" ? BADGE.navy : BADGE.green}`}>{PAIR_LABEL[c.pairType]}</span>
                  </td>
                  <td className={`whitespace-nowrap px-[12px] py-[8px] ${rowText}`}>{formatDateTime(c.initiatedAt)}</td>
                  <td className="px-[12px] py-[8px]">
                    <RecordingBadge rec={c.recording} />
                  </td>
                  <td className="px-[12px] py-[6px]">
                    {c.recording?.status === "ready" ? <RecordingPlayer call={c} compact /> : <span className={mutedText}>—</span>}
                  </td>
                  <td className={`whitespace-nowrap px-[12px] py-[8px] ${mutedText}`}>{c.recording?.expiresAt ? formatDateTime(c.recording.expiresAt).split(",")[0] : "—"}</td>
                  <td className="px-[12px] py-[8px] text-right">
                    <Link href={`/team-calls/history?id=${c.id}`} className={actionBtn("blue")}>
                      Details <ArrowRight className="h-[11px] w-[11px]" />
                    </Link>
                  </td>
                </tr>
              ))}
              {loading && list.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <SkeletonRows rows={paging.limit > 10 ? 10 : paging.limit} />
                  </td>
                </tr>
              )}
              {!loading && list.length === 0 && (
                <tr>
                  <td colSpan={7} className={`px-[12px] py-[26px] text-center ${mutedText}`}>
                    No recorded calls in these dates.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={paging.page}
          limit={paging.limit}
          total={data.total}
          noun={data.total === 1 ? "recording" : "recordings"}
          loading={loading && list.length > 0}
          onPage={paging.setPage}
          onLimit={paging.setLimit}
        />
      </section>
    </div>
  );
}
