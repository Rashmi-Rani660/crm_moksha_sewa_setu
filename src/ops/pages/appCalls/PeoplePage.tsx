"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import { useSearchParams } from "@/ops/opsNavigation";
import { ArrowRight, Download, PhoneIncoming, PhoneMissed, PhoneOutgoing, RefreshCw, Search, UsersRound } from "lucide-react";
import { PageHeader, PanelHeader, actionBtn, iconBtn, mutedText, outlineBtn, panel, ringShadow, rowText, searchInput, tbody, th, theadRow, tr } from "@/ops/components/chatbot/chatbotTheme";
import DateRangeFilter, { rangeFileTag, rangeLabel, resolveRange, type DateRange } from "@/ops/components/chatbot/DateRangeFilter";
import { downloadCsv, formatDateTime, timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, PersonAvatar, ROLE_STYLE, SkeletonRows, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import type { TeamRole } from "@/ops/lib/teamMessagesApi";
import { CallsSampleBanner, Pagination, RolePill, usePaging } from "@/ops/components/teamCalls/teamCallsUi";
import { talkTime, teamCallsApi, type TeamCallPersonStats } from "@/ops/lib/teamCallsApi";

/*
 * Moksha Sewa Calls → Staff & Volunteers: each person's calls — made, received, answered, missed, declined — and how
 * long they talked. A row opens that person's call history.
 */

type SortKey = "calls" | "talk" | "missed" | "recent";

export default function TeamCallPeoplePage() {
  return (
    <Suspense fallback={<div className={`p-[20px] ${mutedText}`}>Loading…</div>}>
      <People />
    </Suspense>
  );
}

function People() {
  const params = useSearchParams();
  const [range, setRange] = useState<DateRange>({ key: "30d" });
  const [role, setRole] = useState<TeamRole | "all">((params.get("role") as TeamRole) || "all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("calls");
  const [reload, setReload] = useState(0);
  const { data, source, error, loading } = useTeamData(
    `${JSON.stringify(range)}|${role}|${reload}`,
    () => teamCallsApi.people({ ...resolveRange(range), role }),
    [] as TeamCallPersonStats[],
    "Could not load the people."
  );

  const needle = search.trim().toLowerCase();
  const rows = useMemo(() => {
    const list = data.filter((p) => !needle || `${p.name} ${p.phone ?? ""} ${p.designation ?? ""} ${p.department ?? ""}`.toLowerCase().includes(needle));
    const by: Record<SortKey, (x: TeamCallPersonStats, y: TeamCallPersonStats) => number> = {
      calls: (x, y) => y.made + y.received - (x.made + x.received),
      talk: (x, y) => y.talkSec - x.talkSec,
      missed: (x, y) => y.missed - x.missed,
      recent: (x, y) => (y.lastCallAt ?? "").localeCompare(x.lastCallAt ?? ""),
    };
    return [...list].sort(by[sort]);
  }, [data, needle, sort]);

  // 10 people a page (the people API sends everyone at once, so the pages are cut here)
  const paging = usePaging(`${JSON.stringify(range)}|${role}|${needle}|${sort}`);
  const pages = Math.max(1, Math.ceil(rows.length / paging.limit));
  const page = Math.min(paging.page, pages);
  const pageRows = rows.slice((page - 1) * paging.limit, page * paging.limit);
  const roleCount = (r: TeamRole) => data.filter((p) => p.role === r).length;

  const sum = (k: "made" | "received" | "missed" | "talkSec") => data.reduce((s, p) => s + p[k], 0);
  const v = (n: number) => (loading && !data.length ? "—" : n.toLocaleString("en-IN"));

  const exportCsv = () =>
    downloadCsv(
      `call-people-${rangeFileTag(range)}.csv`,
      [
        ["Name", "Role", "Designation", "Phone", "Calls made", "Calls received", "Answered", "Missed", "Declined", "Talk time", "Avg. call", "Last call"],
        ...rows.map((p) => [
          p.name,
          ROLE_STYLE[p.role].label,
          p.designation ?? "",
          p.phone ?? "",
          p.made,
          p.received,
          p.completed,
          p.missed,
          p.declined,
          talkTime(p.talkSec),
          talkTime(p.avgTalkSec),
          p.lastCallAt ? formatDateTime(p.lastCallAt) : "",
        ]),
      ],
      { title: "Moksha Sewa — Calls by Staff & Volunteers", period: rangeLabel(range) }
    );

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={UsersRound}
        title={
          <span className="flex items-center gap-[10px]">
            Calls by Staff & Volunteers <SourceChip source={source} />
          </span>
        }
        sub="Who calls, who answers, and how long they talk"
      >
        <DateRangeFilter value={range} onChange={setRange} />
        <button type="button" onClick={exportCsv} disabled={!rows.length} className={outlineBtn}>
          <Download className="h-[12px] w-[12px]" /> Export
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

      <div className="grid shrink-0 grid-cols-2 gap-[10px] lg:grid-cols-4">
        <StatCard title="People" value={v(data.length)} icon={UsersRound} tone="navy" note={role === "all" ? "Staff & volunteers" : ROLE_STYLE[role].label} />
        <StatCard title="Calls Made" value={v(sum("made"))} icon={PhoneOutgoing} tone="orange" note={`Talked ${talkTime(sum("talkSec") / 2)}`} />
        <StatCard title="Calls Received" value={v(sum("received"))} icon={PhoneIncoming} tone="green" note="Incoming to them" />
        <StatCard title="Missed by Them" value={v(sum("missed"))} icon={PhoneMissed} tone="red" note="Rang without an answer" />
      </div>

      <section className={`mt-[12px] min-w-0 ${panel}`} style={ringShadow}>
        <PanelHeader icon={UsersRound} title="Everyone" sub={`${rows.length} ${rows.length === 1 ? "person" : "people"}`}>
          <div className="flex flex-wrap items-center gap-[6px]">
            <div className="flex gap-[3px]">
              {(["all", "staff", "volunteer"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`rounded-[5px] px-[8px] py-[3px] text-[8px] font-semibold transition ${
                    role === r ? "bg-[#0A2B5E] text-white shadow-sm" : "border border-[#e8e5df] bg-white text-[#334155] hover:border-[#134698]/40"
                  }`}
                >
                  {r === "all" ? "All" : ROLE_STYLE[r].label}
                  {r !== "all" && role === "all" && !loading && <span className="ml-[4px] opacity-70">({roleCount(r)})</span>}
                </button>
              ))}
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-[28px] rounded-[6px] border border-[#e8e5df] bg-white px-[6px] text-[8px] font-semibold text-[#334155] outline-none"
            >
              <option value="calls">Most calls</option>
              <option value="talk">Most talk time</option>
              <option value="missed">Most missed</option>
              <option value="recent">Called recently</option>
            </select>
            <div className="relative w-[200px]">
              <Search className="pointer-events-none absolute left-[8px] top-1/2 h-[12px] w-[12px] -translate-y-1/2 text-[#94a3b8]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or phone…" className={`${searchInput} !h-[28px] !pl-[25px]`} />
            </div>
          </div>
        </PanelHeader>
        <div className={`overflow-x-auto transition-opacity duration-150 ${loading && data.length ? "opacity-55" : ""}`} aria-busy={loading}>
          <table className="w-full min-w-[1000px] text-left">
            <thead>
              <tr className={theadRow}>
                <th className={th}>Person</th>
                <th className={th}>Role</th>
                <th className={`${th} text-center`}>Made</th>
                <th className={`${th} text-center`}>Received</th>
                <th className={`${th} text-center`}>Answered</th>
                <th className={`${th} text-center`}>Missed</th>
                <th className={`${th} text-center`}>Declined</th>
                <th className={th}>Talk time</th>
                <th className={th}>Avg. call</th>
                <th className={th}>Last call</th>
                <th className={`${th} text-right`}>Calls</th>
              </tr>
            </thead>
            <tbody className={tbody}>
              {pageRows.map((p) => {
                const total = p.made + p.received;
                return (
                  <tr key={p.id} className={tr}>
                    <td className="px-[12px] py-[8px]">
                      <div className="flex items-center gap-[8px]">
                        <PersonAvatar person={p} size={30} />
                        <div className="min-w-0">
                          <p className={`truncate ${rowText}`}>{p.name}</p>
                          <p className={`truncate ${mutedText}`}>{[p.designation, p.department].filter(Boolean).join(" · ")}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <RolePill role={p.role} />
                    </td>
                    <td className={`px-[12px] py-[8px] text-center ${rowText}`}>{p.made}</td>
                    <td className={`px-[12px] py-[8px] text-center ${rowText}`}>{p.received}</td>
                    <td className="px-[12px] py-[8px] text-center text-[8.5px] font-semibold text-[#23714a]">{p.completed}</td>
                    <td className={`px-[12px] py-[8px] text-center text-[8.5px] font-semibold ${p.missed ? "text-[#c62828]" : "text-[#94a3b8]"}`}>{p.missed}</td>
                    <td className={`px-[12px] py-[8px] text-center text-[8.5px] font-semibold ${p.declined ? "text-[#e85a05]" : "text-[#94a3b8]"}`}>{p.declined}</td>
                    <td className="px-[12px] py-[8px]">
                      <p className={rowText}>{talkTime(p.talkSec)}</p>
                      {total > 0 && (
                        <span className="mt-[3px] block h-[4px] w-[90px] overflow-hidden rounded-full bg-[#edf2f8]">
                          <span className="block h-full rounded-full bg-[#23714a]" style={{ width: `${Math.round((p.completed / total) * 100)}%` }} title="Answered share" />
                        </span>
                      )}
                    </td>
                    <td className={`px-[12px] py-[8px] ${rowText}`}>{p.completed ? talkTime(p.avgTalkSec) : "—"}</td>
                    <td className={`whitespace-nowrap px-[12px] py-[8px] ${mutedText}`} title={p.lastCallAt ? formatDateTime(p.lastCallAt) : undefined}>
                      {p.lastCallAt ? timeAgo(p.lastCallAt) : "—"}
                    </td>
                    <td className="px-[12px] py-[8px] text-right">
                      <Link href={`/team-calls/history?person=${p.id}`} className={actionBtn("blue")}>
                        View <ArrowRight className="h-[11px] w-[11px]" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {loading && data.length === 0 && (
                <tr>
                  <td colSpan={11}>
                    <SkeletonRows rows={6} />
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={11} className={`px-[12px] py-[26px] text-center ${mutedText}`}>
                    Nobody matches.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          limit={paging.limit}
          total={rows.length}
          noun={rows.length === 1 ? "person" : "people"}
          onPage={paging.setPage}
          onLimit={paging.setLimit}
        />
      </section>
    </div>
  );
}
