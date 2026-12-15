"use client";
import { opsHref } from "@/ops/opsRoutes";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleX,
  ClipboardCheck,
  Eye,
  FolderOpen,
  Hourglass,
  Map as MapIcon,
  RefreshCcw,
  Search,
  Truck,
  Users,
} from "lucide-react";
import typography from "@/ops/PagesTypography.module.css";
import { casesApi, SlaBreach } from "@/ops/lib/casesApi";
import { CaseSummary, CaseStatus } from "@/ops/lib/types";
import { useOpsMe } from "@/ops/lib/useOpsMe";
import { CASE_STATUS_META, CASE_PRIORITY_META, formatDateTime } from "@/ops/lib/statusMeta";
import {
  DateRangeFilter,
  ListStatCard as StatCard,
  SidebarBar,
  SidebarCard,
  SidebarDonut,
  TONE_PILL,
  matchesDateRange,
  percentage,
} from "@/ops/components/ui/ListKit";

// Leaflet touches `window` at load time — must never run during SSR. Toggled on-demand rather
// than always rendered: with a busy caseload, a wall-to-wall pin map isn't a great default view —
// this page's job is the sortable/filterable list, so the map is an opt-in extra, not the default.
const CasesMap = dynamic(() => import("@/ops/components/charts/CasesMap"), {
  ssr: false,
  loading: () => <div className="flex h-72 items-center justify-center text-xs text-text-muted">Loading map…</div>,
});

/* ============================================================
   GROUPS, HELPERS & STYLES
============================================================ */

type GroupKey = "" | "NEW" | "UNDER_VERIFICATION" | "APPROVED" | "ACTIVE" | "CLOSED" | "CANCELLED";

/** Statuses where field work is under way or being wrapped up (after approval, before closure). */
const ACTIVE_STATUSES: CaseStatus[] = [
  "VOLUNTEER_ASSIGNED",
  "TRANSPORT_ARRANGED",
  "CREMATION_IN_PROGRESS",
  "CREMATION_COMPLETED",
  "DOCS_UPLOADED",
];

const GROUP_TABS: { key: GroupKey; label: string }[] = [
  { key: "", label: "All Cases" },
  { key: "NEW", label: "New" },
  { key: "UNDER_VERIFICATION", label: "Under Verification" },
  { key: "APPROVED", label: "Approved" },
  { key: "ACTIVE", label: "In Progress" },
  { key: "CLOSED", label: "Closed" },
  { key: "CANCELLED", label: "Cancelled" },
];

function inGroup(status: CaseStatus, group: GroupKey) {
  if (!group) return true;
  if (group === "ACTIVE") return ACTIVE_STATUSES.includes(status);
  if (group === "CANCELLED") return status === "CANCELLED" || status === "REJECTED";
  return status === group;
}

const PRIORITY_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  LOW: { bg: "#F4F5F7", color: "#54657E", border: "#E2E5E9" },
  NORMAL: { bg: "#EBF5FF", color: "#2B7BD4", border: "#CCE5FF" },
  HIGH: { bg: "#FFF4ED", color: "#D95D1A", border: "#FCD8C5" },
  CRITICAL: { bg: "#FFF1F2", color: "#BE123C", border: "#FECDD3" },
};

/* ============================================================
   PAGE
============================================================ */

export default function CasesPage() {
  const router = useRouter();
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [breaches, setBreaches] = useState<SlaBreach[]>([]);
  const [showMap, setShowMap] = useState(false);

  // Filters
  const [groupFilter, setGroupFilter] = useState<GroupKey>("");
  const [statusFilter, setStatusFilter] = useState<CaseStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [dateRangeFilter, setDateRangeFilter] = useState<DateRangeFilter>("ALL");
  const [search, setSearch] = useState("");
  // CRM office: whose cases ("" all, "none" not given to a manager yet, or a manager's id).
  const [managerFilter, setManagerFilter] = useState("");
  const me = useOpsMe();
  const isManager = Boolean(me?.isCaseManager);
  const managerOptions = useMemo(() => {
    const byId = new Map<string, string>();
    cases.forEach((c) => c.caseManager && byId.set(c.caseManager._id, c.caseManager.name));
    return [...byId.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [cases]);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const loadCases = async () => {
    setLoading(true);
    setError("");
    try {
      setCases((await casesApi.list()) || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load cases from server.");
      setCases([]);
    } finally {
      setLoading(false);
    }
  };

  // First load: `loading` already starts true, so only the results are set here.
  useEffect(() => {
    casesApi
      .list()
      .then((data) => setCases(data || []))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load cases from server."))
      .finally(() => setLoading(false));
    casesApi.slaBreaches().then(setBreaches).catch(() => setBreaches([]));
  }, []);

  // Counts
  const total = cases.length;
  const countOf = (pred: (c: CaseSummary) => boolean) => cases.filter(pred).length;
  const awaitingCount = useMemo(
    () => countOf((c) => c.status === "NEW" || c.status === "UNDER_VERIFICATION"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cases]
  );
  const activeCount = useMemo(
    () => countOf((c) => c.status === "APPROVED" || ACTIVE_STATUSES.includes(c.status)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cases]
  );
  const closedCount = useMemo(() => countOf((c) => c.status === "CLOSED"), [cases]); // eslint-disable-line react-hooks/exhaustive-deps
  const droppedCount = useMemo(
    () => countOf((c) => c.status === "CANCELLED" || c.status === "REJECTED"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cases]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      if (!inGroup(c.status, groupFilter)) return false;
      if (statusFilter && c.status !== statusFilter) return false;
      if (priorityFilter && c.priority !== priorityFilter) return false;
      if (managerFilter === "none" && c.caseManager) return false;
      if (managerFilter && managerFilter !== "none" && c.caseManager?._id !== managerFilter) return false;
      if (!matchesDateRange(c.createdAt, dateRangeFilter)) return false;
      if (q) {
        const haystack = [
          c.caseId,
          c.city,
          c.request?.requestNo,
          c.request?.requester?.name,
          c.request?.requester?.phone,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [cases, groupFilter, statusFilter, priorityFilter, managerFilter, dateRangeFilter, search]);

  const totalPages = Math.max(1, Math.ceil(visible.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, visible.length);
  const pageRows = visible.slice(startIndex, endIndex);

  const cityStats = useMemo(() => {
    const byCity = new Map<string, number>();
    cases.forEach((c) => byCity.set(c.city || "Unknown", (byCity.get(c.city || "Unknown") ?? 0) + 1));
    return [...byCity.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value]) => ({ label, value, percentage: percentage(value, total) }));
  }, [cases, total]);

  function resetFilters() {
    setGroupFilter("");
    setStatusFilter("");
    setPriorityFilter("");
    setManagerFilter("");
    setDateRangeFilter("ALL");
    setSearch("");
    setPage(1);
  }

  const selectClass =
    "h-[30px] appearance-none rounded-[6px] border border-[#e3e4e0] bg-white pl-[10px] pr-[26px] text-[8.5px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#c39a43]";

  return (
    <div className={`${typography.pages} w-full min-w-0 bg-[#fffefb] text-[#182238] px-[18px] pb-[15px] pt-[14px]`}>
      {/* HEADER */}
      <div className="flex flex-col gap-[12px] lg:flex-row lg:items-start lg:justify-between lg:gap-[20px]">
        <div>
          <h1 className="text-[20px] font-semibold leading-[25px] tracking-[-0.35px] text-[#293681]">{isManager ? "My Cases" : "Cases"}</h1>
          <p className="mt-[2px] text-[10px] font-semibold leading-[16px] text-slate-500">
            {isManager
              ? "Cases given to you: assign field tasks to staff or volunteers, follow them and close the case."
              : "Operational cases from verification through closure. Give each new case to a case manager."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[8px] sm:gap-[12px] lg:shrink-0 pt-[2px]">
          <button
            type="button"
            onClick={loadCases}
            className="flex h-[36px] items-center gap-[8px] rounded-[5px] border border-[#E0E5EB] bg-white px-[15px] text-[10px] font-semibold text-[#172762] hover:bg-slate-50 transition"
          >
            <RefreshCcw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="flex h-[36px] items-center gap-[8px] rounded-[5px] bg-[#293681] px-[17px] text-[10px] font-semibold text-white shadow-[0_2px_5px_rgba(41,54,129,0.2)] hover:bg-[#1f2a68] transition"
          >
            <MapIcon size={15} />
            {showMap ? "Hide Map" : "Show Map"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-[10px] rounded-[6px] border border-red-200 bg-red-50 px-[11px] py-[8px] text-[10px] font-semibold text-red-700">
          {error}
        </div>
      )}

      {showMap && (
        <div className="mt-[14px] overflow-hidden rounded-[7px] border border-[#E0E5EB] bg-white p-2">
          <CasesMap />
        </div>
      )}

      {breaches.length > 0 && (
        <div className="mt-[14px] rounded-[7px] border border-amber-300 bg-amber-50 p-[10px]">
          <div className="flex items-center gap-2 text-[10px] font-semibold text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5" />
            {breaches.length} case{breaches.length === 1 ? "" : "s"} breaching SLA
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {breaches.map((b) => (
              <button
                key={`${b._id}-${b.breachReason}`}
                onClick={() => router.push(opsHref(`/cases/${b._id}`))}
                className="rounded-md border border-amber-300 bg-white px-2 py-1 text-[9.5px] font-medium text-amber-800 hover:bg-amber-100"
                title={b.breachReason}
              >
                {b.caseId} — {b.breachReason}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MAIN GRID: [LEFT TABLE & STATS] [RIGHT SIDEBAR 255px] */}
      <div className="mt-[22px] grid min-w-0 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_255px] gap-[16px]">
        <main className="min-w-0 flex-1 overflow-hidden">
          {/* STAT CARDS */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-[10px]">
            <StatCard label="TOTAL CASES" value={total} change="Live" tone="emerald" icon={FolderOpen} />
            <StatCard
              label="AWAITING VERIFICATION"
              value={awaitingCount}
              change={`${percentage(awaitingCount, total).toFixed(1)}%`}
              tone="amber"
              icon={Hourglass}
            />
            <StatCard
              label="APPROVED / ACTIVE"
              value={activeCount}
              change={`${percentage(activeCount, total).toFixed(1)}%`}
              tone="blue"
              icon={Truck}
            />
            <StatCard
              label="CLOSED"
              value={closedCount}
              change={`${percentage(closedCount, total).toFixed(1)}%`}
              tone="purple"
              icon={CheckCircle2}
            />
            <StatCard
              label="CANCELLED / REJECTED"
              value={droppedCount}
              change={`${percentage(droppedCount, total).toFixed(1)}%`}
              tone="rose"
              icon={CircleX}
            />
          </div>

          {/* SEARCH & FILTERS STRIP */}
          <div className="mt-[14px] w-full min-w-0 overflow-x-auto rounded-[7px] border border-[#E0E5EB] bg-white p-[8px]">
            <div className="flex items-center gap-[8px] min-w-max">
              <div className="flex shrink-0 items-center gap-[4px]">
                {GROUP_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setGroupFilter(tab.key);
                      setPage(1);
                    }}
                    className={`flex h-[30px] shrink-0 items-center rounded-[5px] px-[10px] text-[9px] font-bold uppercase tracking-wider transition ${
                      groupFilter === tab.key ? "bg-[#293681] text-white" : "bg-[#F1F3F6] text-[#475A83] hover:bg-[#E5E9F0]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* EXACT STATUS */}
              <div className="relative shrink-0">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as CaseStatus | "");
                    setPage(1);
                  }}
                  className={selectClass}
                >
                  <option value="">All Statuses</option>
                  {(Object.keys(CASE_STATUS_META) as CaseStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {CASE_STATUS_META[s].label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
              </div>

              {/* PRIORITY */}
              <div className="relative shrink-0">
                <select
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setPage(1);
                  }}
                  className={selectClass}
                >
                  <option value="">All Priorities</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="NORMAL">Normal</option>
                  <option value="LOW">Low</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
              </div>

              {/* DATE RANGE */}
              <div className="relative shrink-0">
                <select
                  value={dateRangeFilter}
                  onChange={(e) => {
                    setDateRangeFilter(e.target.value as DateRangeFilter);
                    setPage(1);
                  }}
                  className={selectClass}
                >
                  <option value="ALL">Select Date</option>
                  <option value="TODAY">Today</option>
                  <option value="LAST_7_DAYS">Last 7 Days</option>
                  <option value="LAST_30_DAYS">Last 30 Days</option>
                  <option value="THIS_MONTH">This Month</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
              </div>

              {/* CASE MANAGER (CRM office) */}
              {!isManager && (
                <div className="relative shrink-0">
                  <select
                    value={managerFilter}
                    onChange={(e) => {
                      setManagerFilter(e.target.value);
                      setPage(1);
                    }}
                    className="h-[30px] appearance-none rounded-[6px] border border-[#e3e4e0] bg-white pl-[10px] pr-[26px] text-[8.5px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#c39a43]"
                    aria-label="Case manager"
                  >
                    <option value="">All managers</option>
                    <option value="none">No manager yet</option>
                    {managerOptions.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* SEARCH */}
              <div className="relative w-full min-w-[160px] sm:w-[190px] sm:shrink-0">
                <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
                <input
                  type="text"
                  placeholder="Search case ID, family, phone..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="h-[30px] w-full rounded-[6px] border border-[#e3e4e0] bg-white pl-[26px] pr-[10px] text-[8.5px] font-semibold text-[#374156] outline-none focus:border-[#c39a43]"
                />
              </div>

              <button
                type="button"
                onClick={resetFilters}
                className="flex h-[30px] shrink-0 items-center justify-center gap-[5px] rounded-[6px] border border-[#E0E5EB] bg-white px-[10px] text-[9px] font-semibold text-[#1C306A] hover:bg-slate-50 transition"
              >
                <RefreshCcw size={11} />
                Reset
              </button>
            </div>
          </div>

          {/* CASES TABLE */}
          <div
            className="mt-[11px] w-full min-w-0 overflow-x-auto rounded-[6px] border border-[#E2E6EB] bg-white"
            style={{ boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px" }}
          >
            <table className="w-full min-w-[1040px] table-fixed border-collapse">
              <colgroup>
                <col style={{ width: "14%" }} />
                <col style={{ width: "15%" }} />
                <col style={{ width: "11%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "13%" }} />
                <col style={{ width: "13%" }} />
                <col style={{ width: "5%" }} />
                <col style={{ width: "11%" }} />
                <col style={{ width: "10%" }} />
              </colgroup>

              <thead>
                <tr className="h-[32px] border-b border-[#e8e5df] bg-[#233D4D] text-left text-white">
                  <th className="px-[9px] text-[8.5px] font-bold uppercase tracking-wider text-white">CASE ID / REQUEST</th>
                  <th className="px-[8px] text-[8.5px] font-bold uppercase tracking-wider text-white">FAMILY</th>
                  <th className="px-[7px] text-[8.5px] font-bold uppercase tracking-wider text-white">CITY</th>
                  <th className="px-[7px] text-[8.5px] font-bold uppercase tracking-wider text-white">PRIORITY</th>
                  <th className="px-[7px] text-[8.5px] font-bold uppercase tracking-wider text-white">STATUS</th>
                  <th className="px-[7px] text-[8.5px] font-bold uppercase tracking-wider text-white">MANAGER</th>
                  <th className="px-[7px] text-[8.5px] font-bold uppercase tracking-wider text-white text-center">DOCS</th>
                  <th className="px-[7px] text-[8.5px] font-bold uppercase tracking-wider text-white whitespace-nowrap">OPENED</th>
                  <th className="px-[6px] text-[8.5px] font-bold uppercase tracking-wider text-white text-center">ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {loading &&
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={`loading-${idx}`} className="h-[52px] border-t border-[#E9ECF0]">
                      <td colSpan={9} className="px-[10px]">
                        <div className="h-[10px] w-full animate-pulse rounded bg-[#F1F3F5]" />
                      </td>
                    </tr>
                  ))}

                {!loading &&
                  pageRows.map((c) => {
                    const statusMeta = CASE_STATUS_META[c.status];
                    const pill = TONE_PILL[statusMeta.tone] ?? TONE_PILL.neutral;
                    const prio = PRIORITY_STYLE[c.priority] ?? PRIORITY_STYLE.NORMAL;
                    return (
                      <tr
                        key={c._id}
                        onClick={() => router.push(opsHref(`/cases/${c._id}`))}
                        className="min-h-[44px] cursor-pointer border-b border-[#f0f0ec] bg-white hover:bg-slate-50 transition"
                      >
                        <td className="px-[9px] py-[6px] align-middle">
                          <div className="flex flex-col items-start gap-[2px] whitespace-nowrap">
                            <span className="text-[9.5px] font-mono font-bold text-[#14234C]">{c.caseId}</span>
                            <span className="font-semibold text-slate-500" style={{ fontSize: 9.5 }}>
                              {c.request?.requestNo ?? "—"}
                            </span>
                          </div>
                        </td>

                        <td className="px-[8px] align-middle">
                          <div className="flex items-baseline gap-[8px] whitespace-nowrap">
                            <span className="min-w-0 truncate text-[9.5px] font-bold leading-tight text-[#182342]">
                              {c.request?.requester?.name ?? "—"}
                            </span>
                            <span className="shrink-0 text-[8px] font-medium text-slate-500">
                              {c.request?.requester?.phone ?? ""}
                            </span>
                          </div>
                        </td>

                        <td className="px-[7px] align-middle">
                          <span className="block truncate text-[9px] font-bold text-[#182342]" title={c.city}>
                            {c.city}
                          </span>
                        </td>

                        <td className="px-[7px] align-middle">
                          <span
                            className="inline-flex items-center whitespace-nowrap rounded-[4px] px-[6px] py-[2px] text-[8.5px] font-bold uppercase tracking-wider"
                            style={{ backgroundColor: prio.bg, color: prio.color, border: `1px solid ${prio.border}` }}
                          >
                            {CASE_PRIORITY_META[c.priority].label}
                          </span>
                        </td>

                        <td className="px-[7px] align-middle">
                          <span
                            title={statusMeta.label}
                            className={`inline-flex max-w-full items-center gap-[5px] whitespace-nowrap rounded-full px-[8px] py-[2px] text-[8px] font-bold uppercase tracking-wider ${pill.bg}`}
                          >
                            <span className={`h-[5px] w-[5px] shrink-0 rounded-full ${pill.dot}`} />
                            <span className="truncate">{statusMeta.label}</span>
                          </span>
                        </td>

                        <td className="px-[7px] align-middle">
                          {c.caseManager ? (
                            <span className="block truncate text-[9px] font-bold text-[#182342]" title={c.caseManager.name}>
                              {c.caseManager.name}
                            </span>
                          ) : ["CLOSED", "CANCELLED", "REJECTED"].includes(c.status) ? (
                            <span className="text-[9px] font-semibold text-[#94a3b8]">—</span>
                          ) : (
                            <span className="inline-flex whitespace-nowrap rounded-full bg-[#fff4e5] px-[7px] py-[2px] text-[8px] font-bold uppercase tracking-wider text-[#b45309]">
                              No manager
                            </span>
                          )}
                        </td>

                        <td className="px-[7px] text-center align-middle text-[9px] font-bold text-[#182342]">
                          {c.documentCount}
                        </td>

                        <td className="px-[7px] align-middle">
                          {(() => {
                            const formatted = formatDateTime(c.createdAt);
                            const parts = formatted.includes(", ") ? formatted.split(", ") : [formatted, ""];
                            return (
                              <>
                                <span className="block text-[8px] font-semibold text-slate-700">{parts[0]}</span>
                                {parts[1] && <span className="block text-[8px] font-semibold text-[#556488]">{parts[1]}</span>}
                              </>
                            );
                          })()}
                        </td>

                        <td className="px-[6px] align-middle text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(opsHref(`/cases/${c._id}`));
                            }}
                            title="Open case"
                            className="inline-flex h-[28px] w-[28px] items-center justify-center rounded-[5px] border border-[#E2E6EB] bg-white text-[#273D78] hover:bg-[#F7F9FB] transition"
                          >
                            <Eye size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                {!loading && pageRows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="h-[140px] text-center text-xs font-semibold text-[#667085]">
                      {cases.length === 0
                        ? "No cases yet. Convert a request into a case from the Requests page."
                        : "No cases found matching the criteria."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* PAGINATION */}
            <div className="flex h-[45px] items-center justify-between gap-[10px] border-t border-[#E6E9ED] px-[16px]">
              <p className="whitespace-nowrap text-[9px] font-semibold text-[#475A83]">
                {visible.length > 0
                  ? `Showing ${startIndex + 1} to ${endIndex} of ${visible.length} cases`
                  : "Showing 0 cases"}
              </p>

              <div className="flex items-center gap-[5px]">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setPage(Math.max(1, safePage - 1))}
                  className="flex h-[26px] w-[26px] items-center justify-center rounded-[4px] border border-[#E3E7ED] bg-white text-[#3B4D78] disabled:opacity-40"
                >
                  <ChevronLeft size={12} />
                </button>
                <span className="flex h-[26px] min-w-[26px] items-center justify-center rounded-[4px] bg-[#293681] px-[8px] text-[9.5px] font-bold text-white">
                  {safePage}
                </span>
                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                  className="flex h-[26px] w-[26px] items-center justify-center rounded-[4px] border border-[#E3E7ED] bg-white text-[#3B4D78] disabled:opacity-40"
                >
                  <ChevronRight size={12} />
                </button>
              </div>

              <div className="relative">
                <select
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-[26px] w-[94px] appearance-none rounded-[4px] border border-[#E3E3ED] bg-white px-[8px] pr-[22px] text-[9px] font-semibold text-[#536180] outline-none"
                >
                  <option value={10}>10 per page</option>
                  <option value={20}>20 per page</option>
                  <option value={50}>50 per page</option>
                </select>
                <ChevronDown size={9} className="pointer-events-none absolute right-[8px] top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>
        </main>

        {/* RIGHT SIDEBAR */}
        <aside className="grid w-full min-w-0 grid-cols-1 content-start gap-[13px] sm:grid-cols-2 xl:w-[255px] xl:grid-cols-1">
          <SidebarCard title="Case Summary">
            <SidebarDonut
              total={total}
              parts={[
                { label: "Awaiting", value: awaitingCount, color: "#F49B16" },
                { label: "Active", value: activeCount, color: "#3379DE" },
                { label: "Closed", value: closedCount, color: "#2CA25F" },
                { label: "Dropped", value: droppedCount, color: "#94A3B8" },
              ]}
            />
          </SidebarCard>

          <SidebarCard title="Cases by City">
            <div className="px-[12px] pb-[14px] pt-[12px]">
              <div className="space-y-[9px]">
                {cityStats.map((item, index) => (
                  <SidebarBar
                    key={item.label}
                    label={item.label}
                    value={item.value}
                    percentageValue={item.percentage}
                    color={["#D95D1A", "#2B7BD4", "#1E874B", "#8E44AD", "#54657E"][index % 5]}
                  />
                ))}
                {cityStats.length === 0 && (
                  <p className="py-[12px] text-center text-[9.5px] font-semibold text-[#667085]">No city data</p>
                )}
              </div>
            </div>
          </SidebarCard>

          <SidebarCard title="Case Priorities">
            <div className="px-[12px] pb-[14px] pt-[12px]">
              <div className="space-y-[9px]">
                {[
                  { label: "Critical", key: "CRITICAL", color: "#BE123C" },
                  { label: "High", key: "HIGH", color: "#EA3939" },
                  { label: "Normal", key: "NORMAL", color: "#DE941B" },
                  { label: "Low", key: "LOW", color: "#238B4C" },
                ].map((item) => {
                  const value = cases.filter((c) => c.priority === item.key).length;
                  return (
                    <SidebarBar
                      key={item.key}
                      label={item.label}
                      value={value}
                      percentageValue={percentage(value, total)}
                      color={item.color}
                    />
                  );
                })}
              </div>
            </div>
          </SidebarCard>

          <SidebarCard title="Quick Actions">
            <div className="p-2 space-y-1">
              <Link
                href={opsHref("/requests")}
                className="flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition"
              >
                <ClipboardCheck size={13} className="text-[#293681]" />
                Open Requests
              </Link>
              <Link
                href={opsHref("/tasks")}
                className="flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition"
              >
                <Users size={13} className="text-blue-600" />
                Field Tasks (Mobile)
              </Link>
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className="flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition"
              >
                <MapIcon size={13} className="text-purple-600" />
                {showMap ? "Hide Cases Map" : "Show Cases Map"}
              </button>
              <button
                type="button"
                onClick={loadCases}
                className="flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition"
              >
                <RefreshCcw size={13} className="text-emerald-600" />
                Refresh Case List
              </button>
            </div>
          </SidebarCard>
        </aside>
      </div>
    </div>
  );
}
