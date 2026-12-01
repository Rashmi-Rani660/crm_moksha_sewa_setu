"use client";

/** SA-069 — Backup & Recovery Dashboard: live backup runs, capacity, recovery readiness and restore tests. */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authorizedRequest } from "@/lib/api/authorized";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, istTimestamp, number, records, text, type CrmRecord } from "@/lib/crm/data";
import { downloadCsv, openReadingWindow, useRecordActions, nowMs } from "@/lib/crm/useRecordActions";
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
type BackupStatus = "Success" | "Failed" | "Running" | "Expired";
type BackupFilter = "All" | BackupStatus;

interface BackupJob {
  id: string;
  scope: string;
  completed: string;
  destination: string;
  integrity: string;
  status: BackupStatus;
  /** the API run */
  raw: CrmRecord;
}

const STATUS_OF: Record<string, BackupStatus> = { SUCCEEDED: "Success", FAILED: "Failed", RUNNING: "Running", EXPIRED: "Expired" };
const FILTER_CYCLE: BackupFilter[] = ["All", "Success", "Failed", "Running", "Expired"];
const formatBytes = (n?: number) =>
  n === undefined || n === null ? EMPTY : n >= 1_073_741_824 ? `${(n / 1_073_741_824).toFixed(1)} GB` : n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "controls", label: "Controls" },
  { id: "alerts", label: "Alerts & approvals" },
  { id: "history", label: "History" },
  { id: "reports", label: "Reports" },
];

const STATUS_BADGE: Record<BackupStatus, string> = {
  Success: "border border-emerald-200 bg-emerald-50 text-emerald-700",
  Failed: "border border-rose-200 bg-rose-50 text-rose-700",
  Running: "border border-sky-200 bg-sky-50 text-sky-700",
  Expired: "border border-slate-200 bg-slate-50 text-slate-600",
};

export default function SA069BackupDashboard() {
  const router = useRouter();
  const notice = useNotice();
  const act = useRecordActions(notice.show);
  const { can } = act;
  const runs = useCrmQuery<CrmRecord[]>(can("backup.view") ? "/backup/runs?limit=50" : null);
  const policy = useCrmQuery<CrmRecord>(can("backup.view") ? "/backup/policy" : null);
  const health = useCrmQuery<CrmRecord>(can("backup.view") ? "/backup/health" : null);
  const ready = useCrmQuery<CrmRecord>(can("backup.view") ? "/backup/dr/readiness" : null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<BackupFilter>("All");

  const runRows = records(runs.data);
  const liveBackups: BackupJob[] = runRows.map((r) => {
    const status = text(r.status, "");
    const cols = records(r.collections).length;
    return {
      id: `BKP-${text(r.id, "").slice(-6).toUpperCase()}`,
      scope: `${humanize(text(r.trigger, ""))} · ${text(r.documents, "0")} records in ${cols} collection${cols === 1 ? "" : "s"}`,
      completed: shortDateTime(text(r.finishedAt ?? r.startedAt, "")),
      destination: `Encrypted file · ${formatBytes(number(r.bytes))}`,
      integrity: r.sha256 ? `Checksum ${text(r.sha256, "").slice(0, 8)}…` : status === "RUNNING" ? "Writing" : EMPTY,
      status: STATUS_OF[status] ?? "Running",
      raw: r,
    };
  });

  const q = search.trim().toLowerCase();
  const filtered = liveBackups.filter(
    (r) => (filter === "All" || r.status === filter) && (!q || r.id.toLowerCase().includes(q) || r.scope.toLowerCase().includes(q) || r.destination.toLowerCase().includes(q)),
  );
  const selectedRow = liveBackups.find((r) => r.id === selectedId) ?? filtered.find((r) => r.status === "Success") ?? filtered[0];
  const rec = selectedRow?.raw;
  const recId = text(rec?.id, "");
  const failedCount = runRows.filter((r) => text(r.status, "") === "FAILED").length;
  const lastOk = runRows.find((r) => text(r.status, "") === "SUCCEEDED");
  const recent = (["SCHEDULED", "MANUAL"] as const).map((t) => ({ label: humanize(t), ok: runRows.filter((r) => text(r.trigger, "") === t && text(r.status, "") === "SUCCEEDED").length, failed: runRows.filter((r) => text(r.trigger, "") === t && text(r.status, "") === "FAILED").length }));
  const recentMax = Math.max(1, ...recent.map((r) => r.ok + r.failed));

  const cap = (health.data?.capacity ?? {}) as CrmRecord;
  const total = number(cap.totalBytes);
  const free = number(cap.freeBytes);
  const usedPct = total && free !== undefined ? Math.round(((total - free) / total) * 1000) / 10 : undefined;
  const drill = (ready.data?.lastDrill ?? null) as CrmRecord | null;
  const backupAge = number(at(ready.data, "backup.ageHours"));

  /* ---- actions ---- */
  const canManage = can("backup.manage") && !act.busy;
  const cycleFilter = () => setFilter((f) => FILTER_CYCLE[(FILTER_CYCLE.indexOf(f) + 1) % FILTER_CYCLE.length]);
  const exportRegister = () => {
    if (!filtered.length) return notice.show("Nothing to export in this view.");
    downloadCsv(
      `backup-runs-${new Date().toISOString().slice(0, 10)}`,
      ["Job", "Scope", "Completed", "Size", "Checksum", "Status"],
      filtered.map((r) => [r.id, r.scope, r.completed, formatBytes(number(r.raw.bytes)), text(r.raw.sha256, ""), r.status]),
    );
  };
  const requestRestore = async () => {
    if (!rec || text(rec.status, "") !== "SUCCEEDED") return notice.show("Select a successful backup in the register first.");
    const reason = act.ask(`Restore ${selectedRow?.id} (${selectedRow?.completed}) into a separate copy for checking. Why? (at least 5 characters)`, 5);
    if (!reason) return;
    await act.post(`/backup/runs/${recId}/restore`, { reason }, "Restore sent for independent approval.");
  };
  /** Integrity report: re-read the selected backup file and check its checksum */
  const integrityReport = async () => {
    if (!rec || text(rec.status, "") !== "SUCCEEDED") return notice.show("Select a successful backup in the register first.");
    try {
      const r = (await authorizedRequest<CrmRecord>(`/backup/runs/${recId}/verify`, { method: "POST" })).data;
      const ok = r?.valid === true;
      openReadingWindow(`Integrity report · ${selectedRow?.id}`, [
        {
          heading: ok ? "Checksum verified ✓" : "Verification failed ✗",
          body: `${text(r?.message ?? r?.detail, ok ? "The backup file matches the checksum recorded when it was written." : "The file does not match its checksum.")}\n\nBackup: ${selectedRow?.scope}\nWritten: ${selectedRow?.completed}\nSize: ${formatBytes(number(rec.bytes))}\nSHA-256: ${text(rec.sha256, "")}`,
        },
      ]) || notice.show(ok ? "Checksum verified." : "Verification failed.");
    } catch (err) {
      notice.show(err instanceof Error ? err.message : "The backup could not be verified.");
    }
  };
  /** View test evidence: recovery drills and their results */
  const testEvidence = async () => {
    try {
      const drills = records((await authorizedRequest<CrmRecord[]>("/backup/dr/drills?limit=20")).data);
      const lines = drills.map((d) => {
        const res = (d.result ?? null) as CrmRecord | null;
        return `${text(d.drillNo)} · ${humanize(text(d.scenario, ""))} · ${humanize(text(d.status, ""))}${res ? ` · recovered in ${text(res.rtoMinutes)} min, data loss ${text(res.rpoMinutes)} min${res.met === true ? " · target met" : res.met === false ? " · target MISSED" : ""}` : ""}\n  ${text(d.title)}`;
      });
      openReadingWindow("Restore test evidence", [{ heading: `${drills.length} recovery drill(s)`, body: lines.join("\n\n") || "No recovery drill has been recorded yet. Use “Test restore” to plan one." }]) || notice.show("Allow pop-ups to see the evidence.");
    } catch (err) {
      notice.show(err instanceof Error ? err.message : "The drills could not be loaded.");
    }
  };
  /** Test restore: plan a recovery drill on the selected backup */
  const testRestore = async () => {
    if (!rec || text(rec.status, "") !== "SUCCEEDED") return notice.show("Select a successful backup in the register first.");
    const when = act.ask("When will the drill run? (YYYY-MM-DD HH:mm, India time)", 16, new Date(nowMs() + 86_400_000).toISOString().slice(0, 10) + " 11:00");
    const scheduledAt = when ? istTimestamp(when) : undefined;
    if (!when) return;
    if (!scheduledAt) return notice.show("Use the format YYYY-MM-DD HH:mm.");
    const rto = Number(act.ask("Recovery time target (minutes):", 1, "240"));
    const rpo = Number(act.ask("Acceptable data loss (minutes):", 1, "1440"));
    if (!Number.isInteger(rto) || rto < 1 || !Number.isInteger(rpo) || rpo < 0) return notice.show("Targets must be whole minutes.");
    await act.post(
      "/backup/dr/drills",
      { title: `Restore test of ${selectedRow?.id}`, scenario: "DATABASE_RESTORE", scheduledAt, rtoMinutes: rto, rpoMinutes: rpo, backupRunId: recId },
      "Restore test planned.",
    );
  };
  const backupHistory = () => {
    const lines = runRows.map((r) => `${shortDateTime(text(r.startedAt, ""))} · ${humanize(text(r.trigger, ""))} · ${humanize(text(r.status, ""))} · ${formatBytes(number(r.bytes))}${r.error ? `\n  ${text(r.error)}` : ""}${records(r.restores).length ? `\n  restored ${records(r.restores).length} time(s)` : ""}`);
    openReadingWindow("Backup history", [{ heading: `${runRows.length} run(s)`, body: lines.join("\n\n") || "No backups yet." }]) || notice.show("Allow pop-ups to see the history.");
  };
  const capacityAlerts = () => {
    const h = health.data;
    if (!h) return notice.show("Capacity is still loading.");
    const checks = records(h.checks).map((c) => `${c.ok ? "✓" : "✗"} ${text(c.check)} — ${text(c.detail)}`);
    const alerts = (h.alerts as string[] | undefined) ?? [];
    openReadingWindow("Backup capacity & alerts", [
      { heading: alerts.length ? `${alerts.length} alert(s)` : "No alerts", body: alerts.join("\n") || "Backups are current and there is room for the retention period." },
      {
        heading: "Capacity",
        body: `Disk: ${formatBytes(total)} total, ${formatBytes(free)} free${usedPct !== undefined ? ` (${usedPct}% used)` : ""}\nLatest backup: ${formatBytes(number(cap.latestRunBytes))}\nBackups kept: ${text(cap.keptRuns)} (${formatBytes(number(cap.keptBytes))})\nRetention: ${text(cap.retentionDays)} days\nMore backups that fit: ${text(cap.runsThatFit)}\n\n${checks.join("\n")}`,
      },
    ]) || notice.show(alerts[0] ?? "No capacity alerts.");
  };

  return (
    <SuperAdminFrame active="backup-recovery">
      <div className="space-y-2.5">
        <PageHead
          light
          title="Backup & Recovery Dashboard"
          links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ScreenSwitch current="SA-069" screens={backupScreens} />
          </div>
        </PageHead>

        <KpiRow cols={6}>
          <KpiTile tone="blue" value={lastOk ? shortDateTime(text(lastOk.startedAt, "")) : EMPTY} label="Last good backup" sub={backupAge !== undefined ? `${backupAge} h ago` : "None yet"} icon={Radio} />
          <KpiTile tone="green" value={count(failedCount)} label="Failed jobs" sub="Live runs" icon={Bell} />
          <KpiTile tone="orange" value={policy.data?.enabled ? `Daily ${text(policy.data?.dailyAt)}` : "Off"} label="Schedule" sub={`Keep ${text(policy.data?.retentionDays)} days`} icon={CircleCheck} />
          <KpiTile tone="purple" value={usedPct !== undefined ? `${usedPct}%` : EMPTY} label="Disk used" sub={free !== undefined ? `${formatBytes(free)} free` : "Backup disk"} icon={UsersRound} />
          <KpiTile tone="blue" value={drill ? (drill.met === false ? "Missed" : "Met") : "None"} label="Restore test" sub={drill ? `${text(drill.drillNo)} signed off` : "No drill yet"} icon={Network} />
          <KpiTile tone="green" value={count(liveBackups.length)} label="Backup runs" sub="Recorded" icon={Radio} />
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
            <Panel title="Backup & Recovery Dashboard · register">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search records..."
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                  <button type="button" onClick={cycleFilter} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Filter: {filter}</button>
                  <button type="button" onClick={exportRegister} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Export</button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[15px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[14px] font-semibold text-slate-600">
                        <th className="px-2 py-1.5">Job ID</th>
                        <th className="px-2 py-1.5">Backup scope</th>
                        <th className="px-2 py-1.5">Completed</th>
                        <th className="px-2 py-1.5">Destination</th>
                        <th className="px-2 py-1.5">Integrity</th>
                        <th className="px-2 py-1.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((row) => (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedId(row.id)}
                          className={`cursor-pointer transition-colors ${
                            row.id === selectedRow?.id ? "bg-blue-50/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-2 py-1.5 font-semibold text-slate-800 whitespace-nowrap">{row.id}</td>
                          <td className="px-2 py-1.5 font-medium text-slate-700">{row.scope}</td>
                          <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{row.completed}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.destination}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.integrity}</td>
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
                  <PrimaryButton onClick={() => router.push("/dashboard/super-admin/backup-recovery/schedule")}>Review backups</PrimaryButton>
                  <button
                    type="button"
                    onClick={requestRestore}
                    disabled={!canManage}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Request restore
                  </button>
                  <button type="button" onClick={testEvidence} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">View test evidence</button>
                </div>
              </div>
            </Panel>

            <Panel title="Backup success · recent jobs">
              <div className="space-y-2">
                <p className="text-[15px] font-medium text-slate-500">
                  Backup runs by trigger · {runRows.length} recorded
                </p>
                <div className="grid grid-cols-2 items-end gap-4 pt-1">
                  {recent.map((r) => (
                    <div key={r.label} className="flex flex-col items-center gap-1">
                      <span className="text-[15px] font-semibold text-slate-700">
                        {r.ok}
                        {r.failed ? ` · ${r.failed} failed` : ""}
                      </span>
                      <div className={`w-full rounded-t-md ${r.failed ? "bg-amber-500" : "bg-emerald-600"}`} style={{ height: `${Math.max(4, Math.round(((r.ok + r.failed) / recentMax) * 36))}px` }} />
                      <span className="text-[15px] text-slate-500">{r.label}</span>
                    </div>
                  ))}
                </div>
                <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Failed jobs</span>
                    <span className="font-semibold text-slate-800">{count(failedCount)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Storage forecast</span>
                    <span className="font-semibold text-slate-800">{cap.runsThatFit !== undefined && cap.runsThatFit !== null ? `${text(cap.runsThatFit)} more backups fit` : EMPTY}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={backupHistory}>View backup history</PrimaryButton>
                  <button type="button" onClick={capacityAlerts} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Capacity alerts</button>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-2 lg:col-span-4">
            <Panel title="Recovery readiness · actual vs target">
              <div className="space-y-1.5">
                <div className="divide-y divide-slate-100 text-[14px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Last backup age</span>
                    <span className="font-semibold text-slate-800">{backupAge !== undefined ? `${backupAge} h` : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Drill data loss (RPO)</span>
                    <span className="font-semibold text-slate-800">{drill?.rpoMinutes !== undefined ? `${text(drill.rpoMinutes)} min` : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Drill recovery time (RTO)</span>
                    <span className="font-semibold text-slate-800">{drill?.rtoMinutes !== undefined ? `${text(drill.rtoMinutes)} min` : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Readiness</span>
                    <span className="font-semibold text-slate-800">{ready.data ? (ready.data.ready ? "Ready" : `${((ready.data.issues as string[] | undefined) ?? []).length} issue(s)`) : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Storage</span>
                    <span className="font-semibold text-slate-800">{total !== undefined ? `${formatBytes(total - (free ?? 0))} / ${formatBytes(total)}` : EMPTY}</span>
                  </div>
                  <div className="py-1.5">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-slate-500">Storage used</span>
                      <span className="font-semibold text-slate-800">{usedPct !== undefined ? `${usedPct}%` : EMPTY}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${usedPct ?? 0}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Restore test</span>
                    <span className="font-semibold text-slate-800">{drill ? `${drill.met === false ? "Missed" : "Met"} · ${text(drill.drillNo)}` : "No signed-off drill"}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={() => router.push("/dashboard/super-admin/backup-recovery/schedule")}>Review backups</PrimaryButton>
                  <button
                    type="button"
                    onClick={requestRestore}
                    disabled={!canManage}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Request restore
                  </button>
                </div>
              </div>
            </Panel>

            <Panel title="Recovery safeguards">
              <div className="space-y-2">
                <div className="divide-y divide-slate-100 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Checksum</span>
                    <span className="font-semibold text-slate-800">SHA-256 per backup</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Last backup</span>
                    <span className="font-semibold text-slate-800">{lastOk ? `${formatBytes(number(lastOk.bytes))} · ${shortDateTime(text(lastOk.startedAt, ""))}` : "None yet"}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Encryption</span>
                    <span className="font-semibold text-slate-800">Required</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Restore evidence</span>
                    <span className="font-semibold text-slate-800">Review test report</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Production restore</span>
                    <span className="font-semibold text-slate-800">Independent approval</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={integrityReport}>Integrity report</PrimaryButton>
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

