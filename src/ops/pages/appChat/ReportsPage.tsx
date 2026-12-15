"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Briefcase, FileBarChart, FileDown, FileSpreadsheet, FolderOpen, HandHeart, MessageCircle, MessagesSquare, Mic, RefreshCw, ShieldAlert, ShieldCheck, Timer } from "lucide-react";
import { PageHeader, PanelHeader, iconBtn, mutedText, outlineBtn, panel, primaryBtn, ringShadow, rowText, th, theadRow, tr } from "@/ops/components/chatbot/chatbotTheme";
import { ErrorBox, RoleBadge, SampleDataBanner, Skeleton, SkeletonRows, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { duration } from "@/ops/lib/teamMessagesApi";
import { teamExtrasApi, type MonthlyReport } from "@/ops/lib/teamMessagesExtras";
import { exportToExcel } from "@/ops/lib/exportExcel";

/*
 * Volunteer-Staff Messages → Monthly Report: one month at a glance — chats, messages, files, reply time, the most active
 * people and cases — downloadable as Excel or as a printable PDF.
 */

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthName = (key: string) => new Date(`${key}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const lastMonths = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    return monthKey(d);
  });

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export default function TeamReportsPage() {
  const months = lastMonths(12);
  const [month, setMonth] = useState(months[1]);
  const [reload, setReload] = useState(0);
  const { data, source, error, loading } = useTeamData(`${month}|${reload}`, () => teamExtrasApi.report(month), null as MonthlyReport | null, "Could not load the report.");
  const r = loading ? null : data;

  const downloadExcel = () => {
    if (!r) return;
    teamExtrasApi.logAccess("downloaded_report", `Monthly report — ${monthName(month)} (Excel)`);
    const t = r.totals;
    exportToExcel({
      filename: `team-chat-report-${month}`,
      sheetName: monthName(month),
      headers: ["Section", "Name", "Role / Case", "Messages", "Files", "Avg. reply"],
      rows: [
        ["Summary", "Conversations", "", t.conversations, "", ""],
        ["Summary", "Messages", "", t.messages, "", ""],
        ["Summary", "Files shared", "", "", t.files, ""],
        ["Summary", "Voice messages", "", t.voice, "", ""],
        ["Summary", "Active staff / volunteers", `${t.activeStaff} / ${t.activeVolunteers}`, "", "", ""],
        ["Summary", "Average reply time", "", "", "", duration(t.avgReplyMin)],
        ["Summary", "Flagged messages", "", t.flagged, "", ""],
        ...r.weekly.map((w) => ["By week", w.week, "", w.messages, w.files, ""] as const),
        ...r.people.map((p) => ["People", p.name, p.role === "staff" ? "Staff" : "Volunteer", p.messages, p.files, duration(p.avgReplyMin)] as const),
        ...r.cases.map((c) => ["Cases", c.caseNo, `${c.conversations} chats`, c.messages, c.files, ""] as const),
      ],
    });
  };

  const downloadPdf = () => {
    if (!r) return;
    teamExtrasApi.logAccess("downloaded_report", `Monthly report — ${monthName(month)} (PDF)`);
    const t = r.totals;
    const rows = (cells: unknown[][]) => cells.map((c) => `<tr>${c.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("");
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Team chat report — ${esc(monthName(month))}</title><style>
      body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;margin:32px;font-size:12px}
      h1{color:#0A2B5E;font-size:20px;margin:0}h2{color:#0A2B5E;font-size:14px;margin:22px 0 8px;border-bottom:2px solid #fd6e15;padding-bottom:4px}
      .sub{color:#64748b;margin:4px 0 18px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
      .k{border:1px solid #e2e8f0;border-left:4px solid #0A2B5E;border-radius:6px;padding:8px}.k b{display:block;font-size:18px;color:#0A2B5E}.k span{color:#64748b;font-size:10px;text-transform:uppercase}
      table{width:100%;border-collapse:collapse}th{background:#0A2B5E;color:#fff;text-align:left;padding:6px;font-size:10px;text-transform:uppercase}td{padding:6px;border-bottom:1px solid #eef0f3}
      .foot{margin-top:24px;color:#94a3b8;font-size:10px}${source === "sample" ? ".sample{background:#fef3c7;color:#92400e;padding:6px 10px;border-radius:6px;margin-bottom:12px}" : ""}
      @media print{body{margin:14mm}}</style></head><body>
      ${source === "sample" ? '<p class="sample">Sample data — not real figures.</p>' : ""}
      <h1>Moksha Sewa · Volunteer-Staff Messages</h1><p class="sub">Monthly report — ${esc(monthName(month))}</p>
      <div class="grid">
        <div class="k"><span>Conversations</span><b>${t.conversations}</b></div><div class="k"><span>Messages</span><b>${t.messages}</b></div>
        <div class="k"><span>Files shared</span><b>${t.files}</b></div><div class="k"><span>Avg. reply time</span><b>${esc(duration(t.avgReplyMin))}</b></div>
        <div class="k"><span>Voice messages</span><b>${t.voice}</b></div><div class="k"><span>Active staff</span><b>${t.activeStaff}</b></div>
        <div class="k"><span>Active volunteers</span><b>${t.activeVolunteers}</b></div><div class="k"><span>Flagged</span><b>${t.flagged}</b></div>
      </div>
      <h2>By week</h2><table><tr><th>Week</th><th>Messages</th><th>Files</th></tr>${rows(r.weekly.map((x) => [x.week, x.messages, x.files]))}</table>
      <h2>Most active people</h2><table><tr><th>#</th><th>Name</th><th>Role</th><th>Messages</th><th>Files</th><th>Avg. reply</th></tr>${rows(
        r.people.map((p, i) => [i + 1, p.name, p.role === "staff" ? "Staff" : "Volunteer", p.messages, p.files, duration(p.avgReplyMin)])
      )}</table>
      <h2>Cases</h2><table><tr><th>Case</th><th>Chats</th><th>Messages</th><th>Files</th></tr>${rows(r.cases.map((c) => [c.caseNo, c.conversations, c.messages, c.files]))}</table>
      <p class="foot">Generated ${esc(new Date().toLocaleString("en-IN"))}</p>
      <script>window.onload=function(){setTimeout(function(){window.print()},250)}</script></body></html>`);
    w.document.close();
  };

  const maxMsgs = r ? Math.max(...r.people.map((p) => p.messages), 1) : 1;

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={FileBarChart}
        title={
          <span className="flex items-center gap-[10px]">
            Monthly Report <SourceChip source={source} />
          </span>
        }
        sub="Chats, files, reply time and the most active people for one month"
      >
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="h-[30px] rounded-[6px] border border-[#e8e5df] bg-white px-[10px] text-[8.5px] font-semibold text-[#1e293b] outline-none" style={ringShadow}>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthName(m)}
            </option>
          ))}
        </select>
        <button type="button" onClick={downloadExcel} disabled={!r} className={outlineBtn}>
          <FileSpreadsheet className="h-[12px] w-[12px]" /> Excel
        </button>
        <button type="button" onClick={downloadPdf} disabled={!r} className={primaryBtn}>
          <FileDown className="h-[12px] w-[12px]" /> PDF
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
        <StatCard title="Conversations" value={r ? String(r.totals.conversations) : "—"} icon={MessagesSquare} tone="navy" />
        <StatCard title="Messages" value={r ? String(r.totals.messages) : "—"} icon={MessageCircle} tone="blue" />
        <StatCard title="Files Shared" value={r ? String(r.totals.files) : "—"} icon={FolderOpen} tone="orange" note={r ? `${r.totals.voice} voice messages` : undefined} />
        <StatCard title="Avg. Reply Time" value={r ? duration(r.totals.avgReplyMin) : "—"} icon={Timer} tone="green" />
        <StatCard title="Active Staff" value={r ? String(r.totals.activeStaff) : "—"} icon={ShieldCheck} tone="navy" />
        <StatCard title="Active Volunteers" value={r ? String(r.totals.activeVolunteers) : "—"} icon={HandHeart} tone="green" />
        <StatCard title="Voice Messages" value={r ? String(r.totals.voice) : "—"} icon={Mic} tone="blue" />
        <StatCard title="Flagged" value={r ? String(r.totals.flagged) : "—"} icon={ShieldAlert} tone="red" href="/team-messages/flags" />
      </div>

      <div className="mt-[14px] grid gap-[14px] xl:grid-cols-[1fr_1.2fr]">
        <section className={panel} style={ringShadow}>
          <PanelHeader icon={FileBarChart} title="By Week" sub={monthName(month)} />
          <div className="h-[250px] p-[12px]">
            {!r ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={r.weekly} barGap={3}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
                  <XAxis dataKey="week" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} width={32} />
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  <Bar dataKey="messages" name="Messages" fill="#0A2B5E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="files" name="Files" fill="#fd6e15" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Briefcase} title="Cases" sub="Chats about each case" />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Case</th>
                  <th className={th}>Chats</th>
                  <th className={th}>Messages</th>
                  <th className={th}>Files</th>
                </tr>
              </thead>
              <tbody>
                {!r && (
                  <tr>
                    <td colSpan={4}>
                      <SkeletonRows rows={5} avatar={false} />
                    </td>
                  </tr>
                )}
                {r?.cases.map((c) => (
                  <tr key={c.caseNo} className={tr}>
                    <td className={`px-[12px] py-[8px] ${rowText}`}>{c.caseNo}</td>
                    <td className="px-[12px] py-[8px] text-[8.5px]">{c.conversations}</td>
                    <td className="px-[12px] py-[8px] text-[8.5px]">{c.messages}</td>
                    <td className="px-[12px] py-[8px] text-[8.5px]">{c.files}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className={`mt-[14px] ${panel}`} style={ringShadow}>
        <PanelHeader icon={MessagesSquare} title="Most Active People" sub={r ? `${r.people.length} people` : undefined} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr className={theadRow}>
                <th className={th}>#</th>
                <th className={th}>Name</th>
                <th className={th}>Role</th>
                <th className={th}>Messages</th>
                <th className={th}>Files</th>
                <th className={th}>Avg. Reply</th>
              </tr>
            </thead>
            <tbody>
              {!r && (
                <tr>
                  <td colSpan={6}>
                    <SkeletonRows rows={6} />
                  </td>
                </tr>
              )}
              {r?.people.map((p, i) => (
                <tr key={p.id} className={tr}>
                  <td className={`px-[12px] py-[8px] ${mutedText}`}>{i + 1}</td>
                  <td className={`px-[12px] py-[8px] ${rowText}`}>{p.name}</td>
                  <td className="px-[12px] py-[8px]">
                    <RoleBadge role={p.role} />
                  </td>
                  <td className="px-[12px] py-[8px]">
                    <div className="flex items-center gap-[8px]">
                      <span className="h-[6px] w-[90px] overflow-hidden rounded-full bg-[#edf2f8]">
                        <span className="block h-full rounded-full bg-[#0A2B5E]" style={{ width: `${(p.messages / maxMsgs) * 100}%` }} />
                      </span>
                      <span className="text-[8.5px] font-semibold">{p.messages}</span>
                    </div>
                  </td>
                  <td className="px-[12px] py-[8px] text-[8.5px]">{p.files}</td>
                  <td className={`px-[12px] py-[8px] text-[8.5px] font-semibold ${(p.avgReplyMin ?? 0) > 30 ? "text-[#c62828]" : "text-[#23714a]"}`}>{duration(p.avgReplyMin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
