"use client";

/** SA-070 — Backup Schedule & Restoration: the daily backup schedule, restore tests, restores and their approval. */

import { useState } from "react";
import { authorizedRequest } from "@/lib/api/authorized";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { choose, EMPTY, istTimestamp, number, records, text, type CrmRecord } from "@/lib/crm/data";
import { downloadCsv, openReadingWindow, useRecordActions, nowMs } from "@/lib/crm/useRecordActions";
import { useNowMinute } from "@/lib/crm/useResource";
import { humanize, shortDateTime } from "@/lib/format";
import { Bell, CircleCheck, Network, Radio, UsersRound } from "lucide-react";
import {
  KpiRow,
  KpiTile,
  PageHead,
  Panel,
  PrimaryButton,
  SuperAdminFrame,
  useNotice,
} from "@/components/dashboards/super-admin/kit";
import { ScreenSwitch, backupScreens } from "@/components/dashboards/super-admin/screen-switch";

type TabId = "overview" | "controls" | "alerts" | "history" | "reports";
type ScheduleStatus = "Active" | "Paused" | "Scheduled";

interface ScheduleRecord {
  id: string;
  scope: string;
  frequency: string;
  destination: string;
  retention: string;
  status: ScheduleStatus;
  raw: CrmRecord;
}

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "controls", label: "Controls" },
  { id: "alerts", label: "Alerts & approvals" },
  { id: "history", label: "History" },
  { id: "reports", label: "Reports" },
];

const STATUS_BADGE: Record<ScheduleStatus, string> = {
  Active: "border border-emerald-200 bg-emerald-50 text-emerald-700",
  Scheduled: "border border-sky-200 bg-sky-50 text-sky-700",
  Paused: "border border-amber-200 bg-amber-50 text-amber-700",
};

export default function SA070BackupSchedule() {
  const notice = useNotice();
  const act = useRecordActions(notice.show);
  const { can } = act;
  const policy = useCrmQuery<CrmRecord>(can("backup.view") ? "/backup/policy" : null);
  const runs = useCrmQuery<CrmRecord[]>(can("backup.view") ? "/backup/runs?limit=100" : null);
  const drills = useCrmQuery<CrmRecord[]>(can("backup.view") ? "/backup/dr/drills?limit=50" : null);
  const approvals = useCrmQuery<CrmRecord[]>(can("approvals.view") ? "/approvals?type=BACKUP_RESTORE&limit=20" : null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const nowAt = useNowMinute();
  const today = new Date(nowAt);
  const [pickedDay, setSelectedDay] = useState<number | null>(null);
  const selectedDay = pickedDay ?? today.getDate();

  const p = policy.data;
  const runRows = records(runs.data);
  const drillRows = records(drills.data);
  const restoreApprovals = records(approvals.data);
  const pendingRestore = restoreApprovals.find((a) => text(a.status, "") === "PENDING");
  const lastOk = runRows.find((r) => text(r.status, "") === "SUCCEEDED");
  const lastRestore = runRows.flatMap((r) => records(r.restores).map((x): CrmRecord => ({ ...x, run: r }))).sort((a, b) => text(b.at, "").localeCompare(text(a.at, "")))[0];

  const liveSchedules: ScheduleRecord[] = [
    ...(p
      ? [{ id: "SCH-DAILY", scope: "CRM database (all CRM collections)", frequency: p.enabled ? `Daily ${text(p.dailyAt)} IST` : "Off", destination: `Encrypted file · ${text(p.directory)}`, retention: `${text(p.retentionDays)} days`, status: (p.enabled ? "Active" : "Paused") as ScheduleStatus, raw: p }]
      : []),
    ...drillRows
      .filter((d) => text(d.status, "") === "PLANNED")
      .map((d) => ({ id: text(d.drillNo), scope: `Restore test · ${humanize(text(d.scenario, ""))}`, frequency: shortDateTime(text(d.scheduledAt, "")), destination: "Separate copy (no overwrite)", retention: `RTO ${text(d.rtoMinutes)} min · RPO ${text(d.rpoMinutes)} min`, status: "Scheduled" as ScheduleStatus, raw: d })),
  ];

  const q = search.trim().toLowerCase();
  const filtered = liveSchedules.filter((r) => !q || r.id.toLowerCase().includes(q) || r.scope.toLowerCase().includes(q) || r.destination.toLowerCase().includes(q));

  /* ---- calendar of the current month ---- */
  const year = today.getFullYear();
  const month = today.getMonth();
  const monthName = today.toLocaleString("en-IN", { month: "long", year: "numeric" });
  const daysIn = new Date(year, month + 1, 0).getDate();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const dayKey = (iso: string) => {
    const d = new Date(iso);
    return d.getFullYear() === year && d.getMonth() === month ? d.getDate() : null;
  };
  const backupDays = new Set(runRows.filter((r) => text(r.status, "") === "SUCCEEDED").map((r) => dayKey(text(r.startedAt, ""))).filter((d): d is number => d !== null));
  const drillDays = new Set(drillRows.map((d) => dayKey(text(d.scheduledAt, ""))).filter((d): d is number => d !== null));
  const runsOnDay = runRows.filter((r) => dayKey(text(r.startedAt, "")) === selectedDay);
  const drillsOnDay = drillRows.filter((d) => dayKey(text(d.scheduledAt, "")) === selectedDay);

  /* ---- next runs ---- */
  const nextRuns = (n: number) => {
    if (!p?.enabled) return [];
    const [hh, mm] = text(p.dailyAt, "02:30").split(":").map(Number);
    const out: Date[] = [];
    for (let i = 0; out.length < n && i < n + 2; i++) {
      const istDay = new Date(nowMs() + 5.5 * 3_600_000 + i * 86_400_000).toISOString().slice(0, 10);
      const at = new Date(`${istDay}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+05:30`);
      if (at.getTime() > nowMs()) out.push(at);
    }
    return out;
  };
  const next = nextRuns(1)[0];

  /* ---- actions ---- */
  const canManage = can("backup.manage") && !act.busy;
  const exportRegister = () => {
    if (!filtered.length) return notice.show("Nothing to export.");
    downloadCsv(`backup-schedule-${new Date().toISOString().slice(0, 10)}`, ["Schedule", "Scope", "Frequency / when", "Destination", "Retention / targets", "Status"], filtered.map((r) => [r.id, r.scope, r.frequency, r.destination, r.retention, r.status]));
  };
  /** Preview schedule: the next runs, with the option to change the daily schedule */
  const previewSchedule = async () => {
    if (!p) return notice.show("The backup policy is still loading.");
    const list = nextRuns(7).map((d) => shortDateTime(d.toISOString()));
    openReadingWindow("Backup schedule", [
      { heading: p.enabled ? `Daily at ${text(p.dailyAt)} (India time)` : "Scheduled backups are OFF", body: `${list.join("\n") || "No run planned."}\n\nRetention: ${text(p.retentionDays)} days\nLast successful backup: ${p.lastSuccessfulAt ? shortDateTime(text(p.lastSuccessfulAt, "")) : "none yet"}` },
    ]);
    if (!can("backup.manage") || !window.confirm("Change the backup schedule?")) return;
    const enabled = window.confirm("Run backups automatically every day? (OK = on, Cancel = off)");
    const dailyAt = act.ask("Time of the daily backup (HH:mm, India time):", 4, text(p.dailyAt, "02:30"));
    if (!dailyAt) return;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(dailyAt)) return notice.show("Use the 24-hour format HH:mm, e.g. 02:30.");
    const retentionDays = Number(act.ask("Keep backups for how many days? (1–365)", 1, text(p.retentionDays, "30")));
    if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 365) return notice.show("Retention must be 1 to 365 days.");
    await act.post("/backup/policy", { version: number(p.version), enabled, dailyAt, retentionDays }, "Backup schedule updated.", "PATCH");
  };
  const pickRun = () =>
    choose(
      runRows.filter((r) => text(r.status, "") === "SUCCEEDED").slice(0, 15).map((r) => ({ ...r, name: `${shortDateTime(text(r.startedAt, ""))} · ${humanize(text(r.trigger, ""))} · ${text(r.documents)} records` })),
      "Choose the backup (restore point)",
    );
  const requestRestore = async () => {
    const run = pickRun();
    if (!run) return;
    const reason = act.ask("Why is this restore needed? (at least 5 characters) — it goes into a separate copy, production is never overwritten", 5);
    if (!reason) return;
    await act.post(`/backup/runs/${text(run.id, "")}/restore`, { reason }, "Restore sent for independent approval.");
  };
  const testConfiguration = async () => {
    try {
      const h = (await authorizedRequest<CrmRecord>("/backup/health")).data;
      const checks = records(h?.checks).map((c) => `${c.ok ? "✓" : "✗"} ${text(c.check)} — ${text(c.detail)}`);
      const alerts = (h?.alerts as string[] | undefined) ?? [];
      openReadingWindow("Backup configuration test", [
        { heading: h?.ok ? "Configuration OK" : "Problems found", body: checks.join("\n") },
        { heading: alerts.length ? "Alerts" : "No alerts", body: alerts.join("\n") || "Backups are current and there is enough space." },
      ]) || notice.show(h?.ok ? "Configuration OK." : "Problems found — allow pop-ups to see them.");
    } catch (err) {
      notice.show(err instanceof Error ? err.message : "The test could not run.");
    }
  };
  const nextJobs = () => {
    const backups = nextRuns(5).map((d) => `${shortDateTime(d.toISOString())} · daily backup`);
    const tests = drillRows.filter((d) => text(d.status, "") === "PLANNED").map((d) => `${shortDateTime(text(d.scheduledAt, ""))} · ${text(d.drillNo)} restore test (${humanize(text(d.scenario, ""))})`);
    openReadingWindow("Next scheduled jobs", [{ heading: "Coming up", body: [...backups, ...tests].sort().join("\n") || "Nothing scheduled. Scheduled backups may be switched off." }]) || notice.show("Allow pop-ups to see the jobs.");
  };
  /** Review approval: decide a pending restore (Super Admin, not the requester) */
  const reviewApproval = async () => {
    const pending = restoreApprovals.filter((a) => text(a.status, "") === "PENDING");
    if (!pending.length) return notice.show("No restore is waiting for approval.");
    const a = choose(pending.map((x) => ({ ...x, name: `${text(x.approvalNo)} · ${text(x.summary ?? x.entityLabel)}` })), "Restore requests waiting");
    if (!a) return;
    const approve = window.confirm(`${text(a.approvalNo)}\n${text(a.summary ?? a.entityLabel)}\n\nApprove this restore? (Cancel to reject it instead)`);
    const reason = act.ask(approve ? "Approval note (at least 5 characters):" : "Why is it rejected? (at least 5 characters)", 5);
    if (!reason) return;
    await act.post(`/approvals/${text(a.id, "")}/decision`, { decision: approve ? "APPROVE" : "REJECT", reason }, approve ? "Restore approved — it runs into a separate copy." : "Restore rejected.");
  };
  const testRestore = async () => {
    const run = pickRun();
    if (!run) return;
    const when = act.ask("When will the restore test run? (YYYY-MM-DD HH:mm, India time)", 16, new Date(nowMs() + 86_400_000).toISOString().slice(0, 10) + " 11:00");
    if (!when) return;
    const scheduledAt = istTimestamp(when);
    if (!scheduledAt) return notice.show("Use the format YYYY-MM-DD HH:mm.");
    await act.post("/backup/dr/drills", { title: `Restore test of the ${shortDateTime(text(run.startedAt, ""))} backup`, scenario: "DATABASE_RESTORE", scheduledAt, rtoMinutes: 240, rpoMinutes: 1440, backupRunId: text(run.id, "") }, "Restore test planned.");
  };

  return (
    <SuperAdminFrame active="backup-recovery">
      <div className="space-y-2.5">
        <PageHead
          light
          title="Backup Schedule & Restoration"
          links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ScreenSwitch current="SA-070" screens={backupScreens} />
          </div>
        </PageHead>

        <KpiRow cols={6}>
          <KpiTile tone="blue" value={p ? (p.enabled ? `Daily ${text(p.dailyAt)}` : "Off") : EMPTY} label="Schedule" sub="India time" icon={Radio} />
          <KpiTile tone="green" value={p ? `${text(p.retentionDays)}d` : EMPTY} label="Retention" sub="Live policy" icon={Bell} />
          <KpiTile tone="orange" value="AES-256" label="Encryption" sub="Every backup" icon={CircleCheck} />
          <KpiTile tone="purple" value={pendingRestore ? "Waiting" : "None"} label="Restore approval" sub={pendingRestore ? text(pendingRestore.approvalNo) : "Maker-checker"} icon={UsersRound} />
          <KpiTile tone="blue" value={next ? shortDateTime(next.toISOString()) : "Off"} label="Next backup" sub="Scheduled" icon={Network} />
          <KpiTile tone="green" value={String(drillRows.filter((d) => text(d.status, "") === "PLANNED").length).padStart(2, "0")} label="Restore tests" sub="Planned" icon={Radio} />
        </KpiRow>

        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs sm:grid-cols-5">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 text-center text-[14px] font-semibold transition-colors ${
                idx > 0 ? "border-l border-slate-200" : ""
              } ${
                activeTab === tab.id ? "bg-blue-700 text-white" : "bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-8">
            <Panel title="Backup Schedule & Restoration · register">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search records..."
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                                    <button type="button" onClick={exportRegister} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Export</button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[15px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[14px] font-semibold text-slate-600">
                        <th className="px-2 py-1.5">Schedule ID</th>
                        <th className="px-2 py-1.5">Scope</th>
                        <th className="px-2 py-1.5">Frequency</th>
                        <th className="px-2 py-1.5">Destination</th>
                        <th className="px-2 py-1.5">Retention</th>
                        <th className="px-2 py-1.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((row) => (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedId(row.id)}
                          className={`cursor-pointer transition-colors ${
                            row.id === (selectedId || filtered[0]?.id) ? "bg-blue-50/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-2 py-1.5 font-semibold text-slate-800 whitespace-nowrap">{row.id}</td>
                          <td className="px-2 py-1.5 font-medium text-slate-700">{row.scope}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.frequency}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.destination}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.retention}</td>
                          <td className="px-2 py-1.5 text-right whitespace-nowrap">
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[15px] font-semibold ${STATUS_BADGE[row.status]}`}>
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={previewSchedule}>Preview schedule</PrimaryButton>
                  <button type="button" onClick={requestRestore} disabled={!canManage} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Request restore</button>
                  <button type="button" onClick={testConfiguration} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Test configuration</button>
                </div>
              </div>
            </Panel>

            <Panel title={`Backup calendar · ${monthName}`}>
              <div className="space-y-2">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-center text-[14px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[15px] font-semibold text-slate-600">
                        <th className="py-1">Mon</th>
                        <th className="py-1">Tue</th>
                        <th className="py-1">Wed</th>
                        <th className="py-1">Thu</th>
                        <th className="py-1">Fri</th>
                        <th className="py-1">Sat</th>
                        <th className="py-1">Sun</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {weeks.map((week, wIdx) => (
                        <tr key={wIdx}>
                          {week.map((day, dIdx) => (
                            <td key={dIdx} className="p-0.5">
                              {day ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedDay(day)}
                                  title={[backupDays.has(day) ? "backup taken" : "", drillDays.has(day) ? "restore test" : ""].filter(Boolean).join(" · ") || undefined}
                                  className={`w-full rounded py-1 text-[14px] font-medium transition-colors ${
                                    selectedDay === day
                                      ? "bg-blue-600 font-semibold text-white"
                                      : drillDays.has(day)
                                        ? "bg-amber-50 text-amber-800 hover:bg-amber-100"
                                        : backupDays.has(day)
                                          ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                          : "text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  {day}
                                </button>
                              ) : (
                                <span className="block py-1" />
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[15px] text-slate-500">
                  {selectedDay} {today.toLocaleString("en-IN", { month: "short" })} ·{" "}
                  {runsOnDay.length ? `${runsOnDay.length} backup run(s): ${runsOnDay.map((r) => humanize(text(r.status, ""))).join(", ")}` : "no backup run"}
                  {drillsOnDay.length ? ` · ${drillsOnDay.length} restore test(s)` : ""} · green = backup taken, amber = restore test
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <PrimaryButton onClick={previewSchedule}>Preview schedule</PrimaryButton>
                  <button type="button" onClick={nextJobs} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Next scheduled jobs</button>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-2 lg:col-span-4">
            <Panel title="Proposed restore request">
              <div className="space-y-1.5">
                <div className="divide-y divide-slate-100 text-[14px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Restore point</span>
                    <span className="font-semibold text-slate-800">{lastOk ? shortDateTime(text(lastOk.startedAt, "")) : "No backup yet"}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Scope</span>
                    <span className="font-semibold text-slate-800">{lastOk ? `${text(lastOk.documents)} records` : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Target environment</span>
                    <span className="font-semibold text-slate-800">Separate copy (restored_ prefix)</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Waiting request</span>
                    <span className="font-semibold text-slate-800">{pendingRestore ? text(pendingRestore.approvalNo) : "None"}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Approver</span>
                    <span className="font-semibold text-slate-800">Another Super Admin</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Production overwrite</span>
                    <span className="font-semibold text-slate-800">Never — always a separate copy</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={previewSchedule}>Preview schedule</PrimaryButton>
                  <button type="button" onClick={requestRestore} disabled={!canManage} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Request restore</button>
                </div>
              </div>
            </Panel>

            <Panel title="Restoration progress & approval">
              <div className="space-y-2">
                <div className="divide-y divide-slate-100 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Current request</span>
                    <span className="font-semibold text-slate-800">{pendingRestore ? `${text(pendingRestore.approvalNo)} · awaiting approval` : "None waiting"}</span>
                  </div>
                  <div className="py-1.5">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-slate-500">Last restore</span>
                      <span className="font-semibold text-slate-800">{lastRestore ? `${shortDateTime(text(lastRestore.at, ""))} · ${text(lastRestore.approvalNo)}` : "None yet"}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: lastRestore ? "100%" : "0%" }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Restored into</span>
                    <span className="font-semibold text-slate-800">{lastRestore ? text(lastRestore.targetPrefix) : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Pre-restore snapshot</span>
                    <span className="font-semibold text-slate-800">Required</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Rollback / validation</span>
                    <span className="font-semibold text-slate-800">Documented plan required</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={reviewApproval} disabled={!can("approvals.approve") || act.busy}>Review approval</PrimaryButton>
                  <button type="button" onClick={testRestore} disabled={!canManage} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Test restore</button>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </div>
      {notice.node}
    </SuperAdminFrame>
  );
}

