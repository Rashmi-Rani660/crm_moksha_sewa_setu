"use client";

import Link from "next/link";
import { useState, type ComponentType, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCcw, Search } from "lucide-react";
import typography from "@/ops/PagesTypography.module.css";

/**
 * Building blocks shared by the list pages that use the Field Tasks look: stat cards, the
 * right-hand sidebar cards and bars, status pills, and the date-range / percentage helpers.
 */

export type DateRangeFilter = "ALL" | "TODAY" | "LAST_7_DAYS" | "LAST_30_DAYS" | "THIS_MONTH";

export function percentage(value: number, total: number) {
  if (!total) return 0;
  return (value / total) * 100;
}

export function matchesDateRange(value: string | undefined, range: DateRangeFilter) {
  if (range === "ALL" || !value) return true;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === "TODAY") return date >= startOfToday;
  if (range === "THIS_MONTH") {
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }
  const days = range === "LAST_7_DAYS" ? 7 : 30;
  const startDate = new Date(startOfToday);
  startDate.setDate(startDate.getDate() - (days - 1));
  return date >= startDate;
}

/** Status pill colours, keyed by the tone a status already has in statusMeta. */
export const TONE_PILL: Record<string, { bg: string; dot: string }> = {
  pending: { bg: "bg-amber-50 text-amber-700 ring-1 ring-amber-100", dot: "bg-amber-500" },
  confirmed: { bg: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100", dot: "bg-indigo-500" },
  progress: { bg: "bg-sky-50 text-sky-700 ring-1 ring-sky-100", dot: "bg-sky-500" },
  success: { bg: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100", dot: "bg-emerald-500" },
  danger: { bg: "bg-rose-50 text-rose-700 ring-1 ring-rose-100", dot: "bg-rose-500" },
  neutral: { bg: "bg-slate-100 text-slate-600 ring-1 ring-slate-200", dot: "bg-slate-400" },
};

const STAT_TONES = {
  emerald: {
    gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f6fdf8 100%)",
    toneClass: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    numColor: "#047857",
    noteColor: "text-emerald-700",
  },
  amber: {
    gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #fffdf0 100%)",
    toneClass: "bg-amber-50 text-amber-700 ring-amber-100",
    numColor: "#b45309",
    noteColor: "text-amber-600",
  },
  blue: {
    gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f0f7ff 100%)",
    toneClass: "bg-blue-50 text-blue-700 ring-blue-100",
    numColor: "#1d4ed8",
    noteColor: "text-blue-600",
  },
  purple: {
    gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f8f5ff 100%)",
    toneClass: "bg-purple-50 text-purple-700 ring-purple-100",
    numColor: "#7e22ce",
    noteColor: "text-purple-700",
  },
  rose: {
    gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #fff1f2 100%)",
    toneClass: "bg-rose-50 text-rose-700 ring-rose-100",
    numColor: "#be123c",
    noteColor: "text-rose-600",
  },
};

export type StatTone = keyof typeof STAT_TONES;

export function ListStatCard({
  label,
  value,
  change,
  tone,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  change: string;
  tone: StatTone;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
}) {
  const current = STAT_TONES[tone];
  return (
    <div
      className="relative flex flex-col justify-center overflow-hidden rounded-[7px] p-2"
      style={{
        background: current.gradient,
        boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px",
      }}
    >
      <div className="flex items-start gap-1.5">
        <div className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full ring-1 ${current.toneClass}`}>
          <Icon size={16} strokeWidth={1.8} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[8px] tracking-[0.01em]" style={{ color: "#0f172a" }}>
            {label}
          </p>
          <div className="mt-1.5 flex items-end gap-1">
            <span className="tracking-[-0.04em] text-[17px] leading-none font-bold" style={{ color: current.numColor }}>
              {value}
            </span>
          </div>
          <p className={`mt-0.5 text-[7.5px] font-bold ${current.noteColor}`}>{change} current data</p>
        </div>
      </div>
    </div>
  );
}

export function SidebarBar({
  label,
  value,
  percentageValue,
  color,
}: {
  label: string;
  value: number;
  percentageValue: number;
  color: string;
}) {
  return (
    <div className="grid grid-cols-[100px_minmax(0,1fr)_60px] items-center gap-[6px]">
      <span className="truncate text-[10px] font-semibold text-[#334475]">{label}</span>
      <div className="h-[6px] overflow-hidden rounded-full bg-[#E9EDF2]">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.max(percentageValue, value > 0 ? 7 : 0)}%`, backgroundColor: color }}
        />
      </div>
      <span className="whitespace-nowrap text-right text-[10px] font-semibold text-[#334475]">
        {value} ({percentageValue.toFixed(1)}%)
      </span>
    </div>
  );
}

export function SidebarCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div
      className="overflow-hidden rounded-[7px] border border-[#e1e5ec] bg-white"
      style={{ boxShadow: "rgba(0, 0, 0, 0.05) 0px 0px 0px 1px" }}
    >
      <div className="flex h-[32px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-[#f0f3f6] px-3">
        <h2 className="text-[11.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">{title}</h2>
      </div>
      {children}
    </div>
  );
}

/** Donut + legend used at the top of the sidebar. `parts` must be in display order. */
export function SidebarDonut({
  total,
  parts,
}: {
  total: number;
  parts: { label: string; value: number; color: string }[];
}) {
  let acc = 0;
  const stops = parts
    .map((p) => {
      const from = percentage(acc, total);
      acc += p.value;
      return `${p.color} ${from}% ${percentage(acc, total)}%`;
    })
    .join(", ");
  return (
    <div className="px-[12px] pb-[14px] pt-[12px]">
      <div className="flex items-center gap-[10px]">
        <div
          className="flex h-[90px] w-[90px] shrink-0 items-center justify-center rounded-full"
          style={{ background: total > 0 ? `conic-gradient(${stops})` : "#EDF0F3" }}
        >
          <div className="flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full bg-white">
            <span className="text-[13px] font-bold leading-none text-[#141414]">{total}</span>
            <span className="mt-[2px] text-[8.5px] font-semibold uppercase tracking-wide text-[#44537B]">Total</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-[6px]">
          {parts.map((item) => (
            <div key={item.label} className="flex min-w-0 items-center justify-between gap-[6px]">
              <div className="flex min-w-0 items-center gap-[5px]">
                <span className="h-[5px] w-[5px] shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="truncate whitespace-nowrap text-[8.5px] font-semibold text-[#26386D]">{item.label}</span>
              </div>
              <span className="shrink-0 whitespace-nowrap text-[8.5px] font-semibold text-[#26386D]">
                {item.value} ({percentage(item.value, total).toFixed(1)}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   CAUSE BADGES (donations and campaigns share the same causes)
============================================================ */

export const CAUSE_LABEL: Record<string, string> = {
  general: "General",
  cremation: "Cremation",
  ambulance: "Ambulance",
  annadan: "Annadan",
};

export const CAUSE_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  general: { bg: "#F4F5F7", color: "#54657E", border: "#E2E5E9" },
  cremation: { bg: "#FFF4ED", color: "#D95D1A", border: "#FCD8C5" },
  ambulance: { bg: "#EBF5FF", color: "#2B7BD4", border: "#CCE5FF" },
  annadan: { bg: "#EDFAF1", color: "#1E874B", border: "#C8F0D5" },
};

export function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  const pill = TONE_PILL[tone] ?? TONE_PILL.neutral;
  return (
    <span
      className={`inline-flex items-center gap-[5px] rounded-full px-[8px] py-[2px] text-[8px] font-bold uppercase tracking-wider ${pill.bg}`}
    >
      <span className={`h-[5px] w-[5px] shrink-0 rounded-full ${pill.dot}`} />
      {children}
    </span>
  );
}

export function TagBadge({ style, children }: { style: { bg: string; color: string; border: string }; children: ReactNode }) {
  return (
    <span
      className="inline-flex items-center rounded-[4px] px-[6px] py-[2px] text-[8.5px] font-bold uppercase tracking-wider"
      style={{ backgroundColor: style.bg, color: style.color, border: `1px solid ${style.border}` }}
    >
      {children}
    </span>
  );
}

export const FILTER_SELECT_CLASS =
  "h-[30px] appearance-none rounded-[6px] border border-[#e3e4e0] bg-white pl-[10px] pr-[26px] text-[8.5px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#c39a43]";

/** A filter dropdown for the filter strip. */
export function FilterSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="relative shrink-0">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={FILTER_SELECT_CLASS}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
    </div>
  );
}

/* ============================================================
   LIST PAGE SHELL (header, stat cards, filter strip, table,
   pagination, sidebar) — the Field Tasks layout, data-driven
============================================================ */

export interface ListColumn<T> {
  header: string;
  /** Percentage of the table width. */
  width: number;
  align?: "left" | "center" | "right";
  render: (row: T) => ReactNode;
}

export interface ListPageProps<T> {
  title: string;
  subtitle: string;
  /** Plural noun used in the pagination text, e.g. "vehicles". */
  entity: string;
  primaryAction?: { label: string; icon: ComponentType<{ size?: number }>; onClick: () => void };
  onRefresh: () => void;
  loading: boolean;
  error?: string;
  stats: { label: string; value: number | string; change: string; tone: StatTone; icon: ComponentType<{ size?: number; strokeWidth?: number }> }[];
  tabs?: { key: string; label: string }[];
  activeTab?: string;
  onTab?: (key: string) => void;
  /** Extra dropdowns for the filter strip (use <FilterSelect />). */
  filters?: ReactNode;
  search: string;
  onSearch: (value: string) => void;
  searchPlaceholder: string;
  onReset: () => void;
  /** Changes whenever a filter changes, so the table jumps back to page 1. */
  resetKey: string;
  columns: ListColumn<T>[];
  /** Rows after filtering. */
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyMessage: string;
  sidebar: ReactNode;
  /** Modals and other overlays rendered inside the page. */
  children?: ReactNode;
}

export function ListPage<T>(props: ListPageProps<T>) {
  const { columns, rows, loading } = props;
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [lastKey, setLastKey] = useState(props.resetKey);
  if (lastKey !== props.resetKey) {
    setLastKey(props.resetKey);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, rows.length);
  const pageRows = rows.slice(startIndex, endIndex);
  const alignClass = (a?: string) => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");
  const PrimaryIcon = props.primaryAction?.icon;

  return (
    <div className={`${typography.pages} w-full min-w-0 bg-[#fffefb] text-[#182238] px-[18px] pb-[15px] pt-[14px]`}>
      {/* HEADER */}
      <div className="flex items-start justify-between gap-[20px]">
        <div>
          <h1 className="text-[20px] font-semibold leading-[25px] tracking-[-0.35px] text-[#293681]">{props.title}</h1>
          <p className="mt-[2px] text-[10px] font-semibold leading-[16px] text-slate-500">{props.subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-[12px] pt-[2px]">
          <button
            type="button"
            onClick={props.onRefresh}
            className="flex h-[36px] items-center gap-[8px] rounded-[5px] border border-[#E0E5EB] bg-white px-[15px] text-[10px] font-semibold text-[#172762] hover:bg-slate-50 transition"
          >
            <RefreshCcw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          {props.primaryAction && PrimaryIcon && (
            <button
              type="button"
              onClick={props.primaryAction.onClick}
              className="flex h-[36px] items-center gap-[8px] rounded-[5px] bg-[#293681] px-[17px] text-[10px] font-semibold text-white shadow-[0_2px_5px_rgba(41,54,129,0.2)] hover:bg-[#1f2a68] transition"
            >
              <PrimaryIcon size={15} />
              {props.primaryAction.label}
            </button>
          )}
        </div>
      </div>

      {props.error && (
        <div className="mt-[10px] rounded-[6px] border border-red-200 bg-red-50 px-[11px] py-[8px] text-[10px] font-semibold text-red-700">
          {props.error}
        </div>
      )}

      <div className="mt-[22px] grid min-w-0 grid-cols-[minmax(0,1fr)_255px] gap-[16px]">
        <main className="min-w-0 flex-1 overflow-hidden">
          <div className="grid gap-[10px]" style={{ gridTemplateColumns: `repeat(${props.stats.length}, minmax(0, 1fr))` }}>
            {props.stats.map((st) => (
              <ListStatCard key={st.label} {...st} />
            ))}
          </div>

          {/* FILTERS STRIP */}
          <div className="mt-[14px] w-full min-w-0 overflow-x-auto rounded-[7px] border border-[#E0E5EB] bg-white p-[8px]">
            <div className="flex items-center gap-[8px] min-w-max">
              {props.tabs && (
                <div className="flex shrink-0 items-center gap-[4px]">
                  {props.tabs.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => props.onTab?.(t.key)}
                      className={`flex h-[30px] shrink-0 items-center rounded-[5px] px-[10px] text-[9px] font-bold uppercase tracking-wider transition ${
                        props.activeTab === t.key ? "bg-[#293681] text-white" : "bg-[#F1F3F6] text-[#475A83] hover:bg-[#E5E9F0]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
              {props.filters}
              <div className="relative w-[190px] shrink-0">
                <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
                <input
                  type="text"
                  placeholder={props.searchPlaceholder}
                  value={props.search}
                  onChange={(e) => props.onSearch(e.target.value)}
                  className="h-[30px] w-full rounded-[6px] border border-[#e3e4e0] bg-white pl-[26px] pr-[10px] text-[8.5px] font-semibold text-[#374156] outline-none focus:border-[#c39a43]"
                />
              </div>
              <button
                type="button"
                onClick={props.onReset}
                className="flex h-[30px] shrink-0 items-center justify-center gap-[5px] rounded-[6px] border border-[#E0E5EB] bg-white px-[10px] text-[9px] font-semibold text-[#1C306A] hover:bg-slate-50 transition"
              >
                <RefreshCcw size={11} />
                Reset
              </button>
            </div>
          </div>

          {/* TABLE */}
          <div
            className="mt-[11px] w-full min-w-0 overflow-x-auto rounded-[6px] border border-[#E2E6EB] bg-white"
            style={{ boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px" }}
          >
            <table className="w-full min-w-[800px] table-fixed border-collapse">
              <colgroup>
                {columns.map((c) => (
                  <col key={c.header} style={{ width: `${c.width}%` }} />
                ))}
              </colgroup>
              <thead>
                <tr className="h-[32px] border-b border-[#e8e5df] bg-[#233D4D] text-white">
                  {columns.map((c) => (
                    <th
                      key={c.header}
                      className={`px-[8px] text-[8.5px] font-bold uppercase tracking-wider text-white whitespace-nowrap ${alignClass(c.align)}`}
                    >
                      {c.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading &&
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={`loading-${idx}`} className="h-[52px] border-t border-[#E9ECF0]">
                      <td colSpan={columns.length} className="px-[10px]">
                        <div className="h-[10px] w-full animate-pulse rounded bg-[#F1F3F5]" />
                      </td>
                    </tr>
                  ))}
                {!loading &&
                  pageRows.map((row) => (
                    <tr
                      key={props.rowKey(row)}
                      onClick={props.onRowClick ? () => props.onRowClick?.(row) : undefined}
                      className={`min-h-[44px] border-b border-[#f0f0ec] bg-white hover:bg-slate-50 transition ${
                        props.onRowClick ? "cursor-pointer" : ""
                      }`}
                    >
                      {columns.map((c) => (
                        <td key={c.header} className={`px-[8px] py-[6px] align-middle ${alignClass(c.align)}`}>
                          {c.render(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                {!loading && pageRows.length === 0 && (
                  <tr>
                    <td colSpan={columns.length} className="h-[140px] text-center text-xs font-semibold text-[#667085]">
                      {props.emptyMessage}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="flex h-[45px] items-center justify-between gap-[10px] border-t border-[#E6E9ED] px-[16px]">
              <p className="whitespace-nowrap text-[9px] font-semibold text-[#475A83]">
                {rows.length > 0
                  ? `Showing ${startIndex + 1} to ${endIndex} of ${rows.length} ${props.entity}`
                  : `Showing 0 ${props.entity}`}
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

        <aside className="w-[255px] min-w-0 space-y-[13px]">{props.sidebar}</aside>
      </div>

      {props.children}
    </div>
  );
}

/** One row in a Quick Actions card. */
export function QuickAction({
  icon: Icon,
  color,
  children,
  onClick,
  href,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  color: string;
  children: ReactNode;
  onClick?: () => void;
  href?: string;
}) {
  const cls = "flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition";
  const inner = (
    <>
      <Icon size={13} className={color} />
      {children}
    </>
  );
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}
