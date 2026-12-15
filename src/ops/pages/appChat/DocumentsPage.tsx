"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import { useSearchParams } from "@/ops/opsNavigation";
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileText, FolderOpen, Image as ImageIcon, MessagesSquare, Mic, RefreshCw, Search, Video } from "lucide-react";
import {
  BADGE,
  PageHeader,
  PanelHeader,
  actionBtn,
  badge,
  iconBtn,
  mutedText,
  outlineBtn,
  panel,
  ringShadow,
  rowText,
  searchInput,
  tbody,
  th,
  theadRow,
  tr,
} from "@/ops/components/chatbot/chatbotTheme";
import DateRangeFilter, { resolveRange, type DateRange } from "@/ops/components/chatbot/DateRangeFilter";
import { downloadCsv, formatDateTime } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, SkeletonRows, StatCard, useTeamData, MediaBadge, PersonAvatar, RoleBadge, SampleDataBanner, SourceChip } from "@/ops/components/teamMessages/teamMessagesUi";
import { MEDIA_LABEL, fileSize, readableName, teamMessagesApi, voiceSeconds, type TeamShare } from "@/ops/lib/teamMessagesApi";

/*
 * Volunteer-Staff Messages → Shared Documents: every file a staff member or volunteer sent to another — as a chat
 * attachment or from the apps' Shared Documents screen — with who sent it, to whom, for which case, and whether it was
 * later unshared.
 */

type Kind = TeamShare["file"]["kind"] | "all";
const KINDS: { key: Kind; label: string }[] = [
  { key: "all", label: "All files" },
  { key: "document", label: "Documents" },
  { key: "photo", label: "Photos" },
  { key: "video", label: "Videos" },
  { key: "voice", label: "Voice" },
];
const PAGE_SIZE = 15;

export default function TeamDocumentsPage() {
  return (
    <Suspense fallback={<div className={`p-[20px] ${mutedText}`}>Loading…</div>}>
      <Documents />
    </Suspense>
  );
}

function Documents() {
  const params = useSearchParams();
  const [range, setRange] = useState<DateRange>({ key: "all" });
  const [kind, setKind] = useState<Kind>((params.get("kind") as Kind) || "all");
  const [via, setVia] = useState<"all" | "chat" | "share">("all");
  const [search, setSearch] = useState("");
  // The page number belongs to one set of filters: new filters start again at page 1
  const [paging, setPaging] = useState({ filters: "", page: 1 });
  const [reload, setReload] = useState(0);
  // Every kind is loaded once for the counts; the table filters on screen
  const { data: rows, source, error, loading } = useTeamData(
    `${JSON.stringify(range)}|${reload}`,
    () => teamMessagesApi.shares(resolveRange(range)),
    [] as TeamShare[],
    "Could not load the shared documents."
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter(
      (s) =>
        (kind === "all" || s.file.kind === kind) &&
        (via === "all" || s.source === via) &&
        (!needle || [readableName(s.file.name), s.sharedBy.name, s.sharedWith.name, s.caseNo].some((x) => (x || "").toLowerCase().includes(needle)))
    );
  }, [rows, kind, via, search]);

  const filterKey = `${kind}|${via}|${search}|${JSON.stringify(range)}`;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = paging.filters === filterKey ? Math.min(paging.page, pages) : 1;
  const setPage = (page: number) => setPaging({ filters: filterKey, page });
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const count = (k: Kind) => (loading ? "—" : String(rows.filter((s) => k === "all" || s.file.kind === k).length));
  const totalSize = rows.reduce((sum, s) => sum + (s.file.size || 0), 0);

  const exportCsv = () =>
    downloadCsv("team-shared-documents", [
      ["File", "Type", "Size", "Shared by", "Shared with", "Case", "Shared via", "Date", "Status"],
      ...filtered.map((s) => [
        readableName(s.file.name),
        s.file.kind,
        fileSize(s.file.size),
        s.sharedBy.name,
        s.sharedWith.name,
        s.caseNo ?? "",
        s.source === "chat" ? "Chat" : "Shared Documents",
        formatDateTime(s.createdAt),
        s.unsharedAt ? "Unshared" : "Active",
      ]),
    ]);

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={FolderOpen}
        title={
          <span className="flex items-center gap-[10px]">
            Shared Documents <SourceChip source={source} />
          </span>
        }
        sub="Files sent between staff and volunteers — chat attachments and Shared Documents"
      >
        <DateRangeFilter value={range} onChange={setRange} />
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${loading ? "animate-spin" : ""}`} />
        </button>
        <button type="button" onClick={exportCsv} disabled={!filtered.length} className={outlineBtn}>
          <Download className="h-[12px] w-[12px]" /> Export
        </button>
      </PageHeader>

      {source === "sample" && <SampleDataBanner />}
      {error && (
        <div className="mb-[12px]">
          <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-[10px] md:grid-cols-5">
        <StatCard title="All Files" value={count("all")} icon={FolderOpen} tone="navy" onClick={() => setKind("all")} active={kind === "all"} />
        <StatCard title="Documents" value={count("document")} icon={FileText} tone="red" onClick={() => setKind("document")} active={kind === "document"} />
        <StatCard title="Photos" value={count("photo")} icon={ImageIcon} tone="blue" onClick={() => setKind("photo")} active={kind === "photo"} />
        <StatCard title="Videos" value={count("video")} icon={Video} tone="orange" onClick={() => setKind("video")} active={kind === "video"} />
        <StatCard title="Voice Messages" value={count("voice")} icon={Mic} tone="green" onClick={() => setKind("voice")} active={kind === "voice"} />
      </div>

      <section className={`mt-[14px] ${panel}`} style={ringShadow}>
        <PanelHeader icon={FolderOpen} title="Files" sub={loading ? "Loading…" : `${filtered.length} of ${rows.length} · ${fileSize(totalSize) || "0 KB"} in all`}>
          <div className="flex flex-wrap items-center gap-[6px]">
            <div className="flex gap-[2px] rounded-[6px] border border-[#e8e5df] bg-white p-[2px]">
              {KINDS.map((k) => (
                <button
                  key={k.key}
                  type="button"
                  onClick={() => setKind(k.key)}
                  className={`rounded-[4px] px-[8px] py-[3px] text-[8px] font-semibold transition ${kind === k.key ? "bg-[#0A2B5E] text-white" : "text-[#334155] hover:bg-slate-50"}`}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <select
              value={via}
              onChange={(e) => setVia(e.target.value as typeof via)}
              className="h-[28px] rounded-[6px] border border-[#e8e5df] bg-white px-[8px] text-[8px] font-semibold text-[#334155] outline-none"
            >
              <option value="all">Any way</option>
              <option value="chat">Sent in chat</option>
              <option value="share">Shared Documents</option>
            </select>
            <div className="relative w-[220px]">
              <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[13px] w-[13px] -translate-y-1/2 text-[#94a3b8]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="File, person or Case ID…" className={`${searchInput} !h-[28px]`} />
            </div>
          </div>
        </PanelHeader>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left">
            <thead>
              <tr className={theadRow}>
                <th className={th}>File</th>
                <th className={th}>Type</th>
                <th className={th}>Shared By</th>
                <th className={th}>Shared With</th>
                <th className={th}>Case</th>
                <th className={th}>Via</th>
                <th className={th}>Date</th>
                <th className={th}>Status</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className={tbody}>
              {shown.map((s) => {
                const name = s.file.kind === "voice" ? `Voice message (${voiceSeconds(s.file.name)}s)` : readableName(s.file.name);
                return (
                  <tr key={s.id} className={`${tr} ${s.unsharedAt ? "opacity-60" : ""}`}>
                    <td className="max-w-[260px] px-[12px] py-[8px]">
                      <p className={`truncate ${rowText}`} title={name}>
                        {name}
                      </p>
                      <p className={mutedText}>{fileSize(s.file.size) || "—"}</p>
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <MediaBadge kind={s.file.kind}>{MEDIA_LABEL[s.file.kind]}</MediaBadge>
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <Person p={s.sharedBy} />
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <Person p={s.sharedWith} />
                    </td>
                    <td className={`whitespace-nowrap px-[12px] py-[8px] ${rowText}`}>{s.caseNo ?? <span className={mutedText}>—</span>}</td>
                    <td className="px-[12px] py-[8px]">
                      <span className={`${badge} ${s.source === "chat" ? BADGE.blue : BADGE.navy}`}>{s.source === "chat" ? "Chat" : "Shared Documents"}</span>
                    </td>
                    <td className={`whitespace-nowrap px-[12px] py-[8px] ${mutedText}`}>{formatDateTime(s.createdAt)}</td>
                    <td className="px-[12px] py-[8px]">
                      {s.unsharedAt ? (
                        <span className={`${badge} ${BADGE.grey}`} title={`Unshared ${formatDateTime(s.unsharedAt)}`}>
                          Unshared
                        </span>
                      ) : (
                        <span className={`${badge} ${BADGE.green}`}>Active</span>
                      )}
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <div className="flex justify-end gap-[5px]">
                        {s.file.url ? (
                          <a href={s.file.url} target="_blank" rel="noreferrer" className={actionBtn("blue")} title="Open">
                            <ExternalLink className="h-[11px] w-[11px]" />
                          </a>
                        ) : (
                          <span className={`${actionBtn("blue")} cursor-not-allowed opacity-40`} title="No file in sample data">
                            <ExternalLink className="h-[11px] w-[11px]" />
                          </span>
                        )}
                        {s.conversationId && (
                          <Link href={`/team-messages/conversations?id=${s.conversationId}`} className={actionBtn("green")} title="Open the chat">
                            <MessagesSquare className="h-[11px] w-[11px]" /> Chat
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={9}>
                    <SkeletonRows rows={6} />
                  </td>
                </tr>
              )}
              {!loading && shown.length === 0 && (
                <tr>
                  <td colSpan={9} className={`px-[12px] py-[24px] text-center ${mutedText}`}>
                    No files match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-[#e8e5df] bg-[#fafafa] px-[14px] py-[8px]">
            <span className={mutedText}>
              Page {current} of {pages}
            </span>
            <div className="flex gap-[5px]">
              <button type="button" disabled={current <= 1} onClick={() => setPage(current - 1)} className={`${iconBtn} disabled:opacity-40`} aria-label="Previous page">
                <ChevronLeft className="h-[13px] w-[13px]" />
              </button>
              <button type="button" disabled={current >= pages} onClick={() => setPage(current + 1)} className={`${iconBtn} disabled:opacity-40`} aria-label="Next page">
                <ChevronRight className="h-[13px] w-[13px]" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Person({ p }: { p: TeamShare["sharedBy"] }) {
  return (
    <div className="flex items-center gap-[7px]">
      <PersonAvatar person={p} size={26} ring={false} />
      <div className="min-w-0">
        <p className={`truncate ${rowText}`}>{p.name}</p>
        <RoleBadge role={p.role} />
      </div>
    </div>
  );
}
