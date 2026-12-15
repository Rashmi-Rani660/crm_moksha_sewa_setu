"use client";

import { useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import { Download, Eye, FileDown, FileText, History, Megaphone, RefreshCw, Search, Settings2, ShieldCheck } from "lucide-react";
import { BADGE, PageHeader, PanelHeader, badge, iconBtn, mutedText, outlineBtn, panel, ringShadow, rowText, searchInput, th, theadRow, tr } from "@/ops/components/chatbot/chatbotTheme";
import { downloadCsv, formatDateTime, timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, SampleDataBanner, SkeletonRows, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { AUDIT_LABEL, teamExtrasApi, type AuditAction, type AuditEntry } from "@/ops/lib/teamMessagesExtras";

/*
 * Volunteer-Staff Messages → Audit Log: which admin opened which chat or file, exported or downloaded what, and when —
 * from which IP and device. Staff and volunteer chats are private; this keeps admin access to them on record.
 */

const ACTION_STYLE: Record<AuditAction, { cls: string; icon: typeof Eye }> = {
  viewed_chat: { cls: BADGE.blue, icon: Eye },
  exported_chat: { cls: BADGE.orange, icon: Download },
  opened_file: { cls: BADGE.navy, icon: FileText },
  downloaded_report: { cls: BADGE.orange, icon: FileDown },
  sent_announcement: { cls: BADGE.green, icon: Megaphone },
  changed_retention: { cls: BADGE.red, icon: Settings2 },
  reviewed_flag: { cls: BADGE.amber, icon: ShieldCheck },
};

export default function TeamAuditPage() {
  const [reload, setReload] = useState(0);
  const [action, setAction] = useState<AuditAction | "all">("all");
  const [admin, setAdmin] = useState("all");
  const [search, setSearch] = useState("");
  // "Last 24 hours" counts from when the page opened
  const [dayAgo] = useState(() => Date.now() - 24 * 3600_000);
  const { data, source, error, loading } = useTeamData(`${reload}`, () => teamExtrasApi.audit(), [] as AuditEntry[], "Could not load the audit log.");

  const admins = useMemo(() => [...new Set(data.map((e) => e.admin.name))], [data]);
  const needle = search.trim().toLowerCase();
  const shown = data.filter(
    (e) =>
      (action === "all" || e.action === action) &&
      (admin === "all" || e.admin.name === admin) &&
      (!needle || [e.admin.name, e.target, e.ip, e.device].some((x) => x.toLowerCase().includes(needle)))
  );
  const n = (fn: (e: AuditEntry) => boolean) => (loading && !data.length ? "—" : String(data.filter(fn).length));

  const exportCsv = () =>
    downloadCsv("team-chat-audit-log", [
      ["When", "Admin", "Role", "Action", "What", "IP", "Device"],
      ...shown.map((e) => [formatDateTime(e.at), e.admin.name, e.admin.role, AUDIT_LABEL[e.action], e.target, e.ip, e.device]),
    ]);

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={History}
        title={
          <span className="flex items-center gap-[10px]">
            Audit Log <SourceChip source={source} />
          </span>
        }
        sub="Every time an admin opens, exports or changes something in staff-volunteer messages"
      >
        <button type="button" onClick={exportCsv} className={outlineBtn}>
          <Download className="h-[12px] w-[12px]" /> Export CSV
        </button>
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${loading ? "animate-spin" : ""}`} />
        </button>
      </PageHeader>

      {source === "sample" && <SampleDataBanner />}
      {error && (
        <div className="mb-[12px]">
          <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-[10px] md:grid-cols-4">
        <StatCard title="Entries" value={n(() => true)} icon={History} tone="navy" note="On record" onClick={() => setAction("all")} active={action === "all"} />
        <StatCard title="Last 24 Hours" value={n((e) => new Date(e.at).getTime() > dayAgo)} icon={RefreshCw} tone="blue" note="Admin actions" />
        <StatCard title="Chats Viewed" value={n((e) => e.action === "viewed_chat")} icon={Eye} tone="orange" onClick={() => setAction("viewed_chat")} active={action === "viewed_chat"} />
        <StatCard title="Admins" value={loading && !data.length ? "—" : String(admins.length)} icon={ShieldCheck} tone="green" note="Who accessed" />
      </div>

      <section className={`mt-[14px] ${panel}`} style={ringShadow}>
        <PanelHeader icon={History} title="Activity" sub={`${shown.length} entries`}>
          <div className="flex flex-wrap items-center gap-[6px]">
            <select value={action} onChange={(e) => setAction(e.target.value as AuditAction | "all")} className="h-[28px] rounded-[6px] border border-[#e8e5df] bg-white px-[8px] text-[8px] font-semibold text-[#334155] outline-none">
              <option value="all">Every action</option>
              {(Object.keys(AUDIT_LABEL) as AuditAction[]).map((a) => (
                <option key={a} value={a}>
                  {AUDIT_LABEL[a]}
                </option>
              ))}
            </select>
            <select value={admin} onChange={(e) => setAdmin(e.target.value)} className="h-[28px] rounded-[6px] border border-[#e8e5df] bg-white px-[8px] text-[8px] font-semibold text-[#334155] outline-none">
              <option value="all">Every admin</option>
              {admins.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <div className="relative w-[200px]">
              <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[12px] w-[12px] -translate-y-1/2 text-[#94a3b8]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, chat, IP…" className={searchInput} />
            </div>
          </div>
        </PanelHeader>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr className={theadRow}>
                <th className={th}>When</th>
                <th className={th}>Admin</th>
                <th className={th}>Action</th>
                <th className={th}>What</th>
                <th className={th}>IP</th>
                <th className={th}>Device</th>
              </tr>
            </thead>
            <tbody>
              {loading && !data.length && (
                <tr>
                  <td colSpan={6}>
                    <SkeletonRows rows={6} avatar={false} />
                  </td>
                </tr>
              )}
              {shown.map((e) => {
                const st = ACTION_STYLE[e.action];
                return (
                  <tr key={e.id} className={tr}>
                    <td className="px-[12px] py-[8px]">
                      <p className={rowText}>{timeAgo(e.at)}</p>
                      <p className={mutedText}>{formatDateTime(e.at)}</p>
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <p className={rowText}>{e.admin.name}</p>
                      <p className={mutedText}>{e.admin.role}</p>
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <span className={`${badge} ${st.cls}`}>
                        <st.icon className="h-[10px] w-[10px]" /> {AUDIT_LABEL[e.action]}
                      </span>
                    </td>
                    <td className="max-w-[300px] px-[12px] py-[8px]">
                      {e.link ? (
                        <Link href={e.link} className="truncate text-[8.5px] font-semibold text-[#134698] hover:underline">
                          {e.target}
                        </Link>
                      ) : (
                        <span className="truncate text-[8.5px] text-[#1e293b]">{e.target}</span>
                      )}
                    </td>
                    <td className="px-[12px] py-[8px] font-mono text-[8px] text-[#475569]">{e.ip}</td>
                    <td className={`px-[12px] py-[8px] ${mutedText}`}>{e.device}</td>
                  </tr>
                );
              })}
              {!loading && shown.length === 0 && (
                <tr>
                  <td colSpan={6} className={`py-[30px] text-center ${mutedText}`}>
                    Nothing on record for these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
