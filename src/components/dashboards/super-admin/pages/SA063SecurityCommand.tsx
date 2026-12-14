"use client";

/** SA-063 — Security Command Centre: live incidents, login-failure trend, posture and the way to lockdown. */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { qs, useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, records, text, type CrmRecord } from "@/lib/crm/data";
import { downloadCsv } from "@/lib/crm/useRecordActions";
import { useNowMinute } from "@/lib/crm/useResource";
import { humanize, shortDateTime } from "@/lib/format";
import {
  Bell,
  CircleCheck,
  Network,
  Radio,
  UsersRound,
} from "lucide-react";
import {
  KpiRow,
  KpiTile,
  PageHead,
  Panel,
  PrimaryButton,
  SuperAdminFrame,
} from "@/components/dashboards/super-admin/kit";
import { ScreenSwitch, securityScreens } from "@/components/dashboards/super-admin/screen-switch";

type TabId = "overview" | "controls" | "alerts" | "history" | "reports";
type EventStatus = "Open" | "Contained" | "Resolved" | "Closed";
type EventFilter = "All" | EventStatus;

interface SecurityEvent {
  id: string;
  detection: string;
  severity: "Critical" | "High" | "Medium" | "Low";
  owner: string;
  lastSeen: string;
  status: EventStatus;
}

const STATUS_OF: Record<string, EventStatus> = { OPEN: "Open", CONTAINED: "Contained", RESOLVED: "Resolved", CLOSED: "Closed" };
const FILTER_CYCLE: EventFilter[] = ["All", "Open", "Contained", "Resolved", "Closed"];
const LOCKDOWN_HREF = "/dashboard/super-admin/system-security/emergency-lockdown";
type Range = 1 | 7 | 30;
/** Bucket labels and the bucket of a timestamp for a 1 / 7 / 30-day trend (India time) */
function buckets(range: Range, now: number) {
  const ist = (t: number) => new Date(t + 5.5 * 3_600_000);
  if (range === 1) {
    return {
      labels: ["00–04", "04–08", "08–12", "12–16", "16–20", "20–24"],
      of: (iso: string) => Math.floor(ist(new Date(iso).getTime()).getUTCHours() / 4),
    };
  }
  const size = range === 7 ? 1 : 5;
  const n = range === 7 ? 7 : 6;
  const labels = Array.from({ length: n }, (_, i) => {
    const d = ist(now - (n - 1 - i) * size * 86_400_000);
    return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
  });
  return { labels, of: (iso: string) => n - 1 - Math.floor((now - new Date(iso).getTime()) / (size * 86_400_000)) };
}

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "controls", label: "Controls" },
  { id: "alerts", label: "Alerts & approvals" },
  { id: "history", label: "History" },
  { id: "reports", label: "Reports" },
];


const STATUS_BADGE: Record<EventStatus, string> = {
  Open: "border border-rose-200 bg-rose-50 text-rose-700",
  Contained: "border border-amber-200 bg-amber-50 text-amber-700",
  Resolved: "border border-sky-200 bg-sky-50 text-sky-700",
  Closed: "border border-emerald-200 bg-emerald-50 text-emerald-700",
};

export const SECURITY_ROUTES: Record<string, string> = {
  "SA-063": "/dashboard/super-admin/system-security",
  "SA-064": "/dashboard/super-admin/system-security/sessions",
  "SA-065": "/dashboard/super-admin/system-security/devices",
  "SA-066": "/dashboard/super-admin/system-security/incidents",
  "SA-067": "/dashboard/super-admin/system-security/export-control",
  "SA-068": "/dashboard/super-admin/system-security/consent-privacy",
};

export default function SA063SecurityCommand() {
  const router = useRouter();
  const { can } = useCrmAccess();
  const summary = useCrmQuery<CrmRecord>(can("security.view") ? "/security/summary" : null);
  const incidents = useCrmQuery<CrmRecord[]>(can("security.view") ? "/security/incidents?limit=50" : null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<EventFilter>("All");
  const [range, setRange] = useState<Range>(1);
  const now = useNowMinute();
  const failures = useCrmQuery<CrmRecord[]>(
    can("security.view") && now ? `/security/login-events${qs({ event: "LOGIN_FAILED", limit: 100, from: new Date(now - range * 86_400_000).toISOString() })}` : null,
  );
  const latestEvent = useCrmQuery<CrmRecord[]>(can("security.view") ? "/security/login-events?limit=1" : null);
  const challenges = useCrmQuery<CrmRecord[]>(can("security.view") && now ? `/security/login-events${qs({ event: "DEVICE_CHALLENGE_SENT", limit: 100, from: new Date(now - 86_400_000).toISOString() })}` : null);
  const pendingExports = useCrmQuery<CrmRecord[]>(can("reports.view") ? "/exports?status=PENDING_APPROVAL&limit=100" : null);
  const readiness = useCrmQuery<CrmRecord>(can("backup.view") ? "/backup/dr/readiness" : null);

  const liveEvents: SecurityEvent[] = records(incidents.data).map((i) => {
    const sev = text(i.severity, "");
    return {
      id: text(i.incidentNo ?? i.id),
      detection: text(i.title),
      severity: sev === "CRITICAL" ? "Critical" : sev === "HIGH" ? "High" : sev === "LOW" ? "Low" : "Medium",
      owner: i.ownerId ? "Assigned" : "Unassigned",
      lastSeen: shortDateTime(text(records(i.log).at(-1)?.at ?? i.createdAt, "")),
      status: STATUS_OF[text(i.status, "")] ?? "Open",
    };
  });

  const q = search.trim().toLowerCase();
  const filtered = liveEvents.filter(
    (r) =>
      (filter === "All" || r.status === filter) &&
      (!q || r.id.toLowerCase().includes(q) || r.detection.toLowerCase().includes(q) || r.severity.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q)),
  );
  const s = summary.data;
  const b = buckets(range, now);
  const trend = b.labels.map((label, i) => ({ label, value: records(failures.data).filter((e) => b.of(text(e.at, "")) === i).length }));
  const trendMax = Math.max(1, ...trend.map((t) => t.value));
  const trendTotal = trend.reduce((n, t) => n + t.value, 0);
  const lastTelemetry = records(latestEvent.data)[0];
  const lastBackupAt = text(at(readiness.data, "backup.lastSuccessfulAt"), "");
  const drill = (readiness.data?.lastDrill ?? null) as CrmRecord | null;
  const cycleFilter = () => setFilter((f) => FILTER_CYCLE[(FILTER_CYCLE.indexOf(f) + 1) % FILTER_CYCLE.length]);
  const exportQueue = () =>
    downloadCsv(`security-events-${new Date().toISOString().slice(0, 10)}`, ["Event", "Detection", "Severity", "Owner", "Last activity", "Status"], filtered.map((r) => [r.id, r.detection, r.severity, r.owner, r.lastSeen, r.status]));

  return (
    <SuperAdminFrame active="system-security">
      <div className="space-y-2.5">
        <PageHead
          light
          title="Security Command Centre"
          links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ScreenSwitch current="SA-063" screens={securityScreens} />
          </div>
        </PageHead>

        <KpiRow cols={6}>
          <KpiTile tone="red" value={count(s?.criticalIncidents)} label="Critical incidents" sub="Live security" icon={Radio} />
          <KpiTile tone="green" value={count(s?.activeSessions)} label="Active sessions" sub="Live security" icon={Bell} />
          <KpiTile tone="orange" value={count(s?.failedLogins24h)} label="Failed logins · 24h" sub="Live security" icon={CircleCheck} />
          <KpiTile tone="purple" value={count(s?.lockedAccounts)} label="Locked accounts" sub="Too many failures" icon={UsersRound} />
          <KpiTile tone="blue" value={pendingExports.data ? count(records(pendingExports.data).length) : EMPTY} label="Export review" sub="Live security" icon={Network} />
          <KpiTile tone="green" value={count(s?.openIncidents)} label="Open incidents" sub="Live security" icon={Radio} />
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
                activeTab === tab.id
                  ? "bg-blue-700 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-8">
            <Panel title="Security event queue · latest snapshot">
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
                  <button type="button" onClick={exportQueue} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Export</button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[15px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[14px] font-semibold text-slate-600">
                        <th className="px-2 py-1.5">Event ID</th>
                        <th className="px-2 py-1.5">Detection</th>
                        <th className="px-2 py-1.5">Severity</th>
                        <th className="px-2 py-1.5">Owner</th>
                        <th className="px-2 py-1.5">Last seen</th>
                        <th className="px-2 py-1.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((row) => (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedId(row.id)}
                          className={`cursor-pointer transition-colors ${
                            row.id === selectedId ? "bg-blue-50/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-2 py-1.5 font-semibold text-slate-800 whitespace-nowrap">{row.id}</td>
                          <td className="px-2 py-1.5 font-medium text-slate-700">{row.detection}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.severity}</td>
                          <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{row.owner}</td>
                          <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{row.lastSeen}</td>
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
                  <PrimaryButton onClick={() => router.push("/dashboard/super-admin/system-security/incidents")}>Review incident</PrimaryButton>
                  <button type="button" onClick={() => router.push(LOCKDOWN_HREF)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">
                    Open emergency controls
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push("/dashboard/super-admin/system-security/sessions")}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Review sessions
                  </button>
                </div>
              </div>
            </Panel>

            <Panel title={`Failed logins · last ${range === 1 ? "24 hours" : `${range} days`}`}>
              <div className="space-y-2">
                <p className="text-[15px] font-medium text-slate-500">
                  Failed logins by {range === 1 ? "4-hour interval" : range === 7 ? "day" : "5-day period"} · total {trendTotal}
                </p>
                <div className={`grid ${trend.length === 7 ? "grid-cols-7" : "grid-cols-6"} items-end gap-3 pt-1`}>
                  {trend.map((bar) => (
                    <div key={bar.label} className="flex flex-col items-center gap-1">
                      <span className="text-[15px] font-semibold text-slate-700">{bar.value}</span>
                      <div className="w-full rounded-t-md bg-blue-600" style={{ height: `${Math.max(3, Math.round((bar.value / trendMax) * 40))}px` }} />
                      <span className="text-[15px] text-slate-500">{bar.label}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[15px]">
                  <span className="text-slate-600">Critical alerts</span>
                  <span className="font-semibold text-slate-800">{count(s?.criticalIncidents)} · immediate review</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PrimaryButton onClick={() => setRange(range === 7 ? 1 : 7)}>{range === 7 ? "View 24 hours" : "View 7 days"}</PrimaryButton>
                  <button type="button" onClick={() => setRange(range === 30 ? 1 : 30)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">
                    {range === 30 ? "View 24 hours" : "View 30 days"}
                  </button>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-2 lg:col-span-4">
            <Panel title="Security posture & emergency control">
              <div className="space-y-1.5">
                <div className="divide-y divide-slate-100 text-[14px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Telemetry last received</span>
                    <span className="font-semibold text-slate-800">{lastTelemetry ? shortDateTime(text(lastTelemetry.at, "")) : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Locked / active sessions</span>
                    <span className="font-semibold text-slate-800">{count(s?.lockedAccounts)} / {count(s?.activeSessions)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Token reuse · 7 days</span>
                    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[15px] font-semibold text-amber-700">
                      {count(s?.tokenReuse7d)} · review
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Password resets · 24h</span>
                    <span className="font-semibold text-slate-800">{count(s?.passwordResets24h)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Backup / restore test</span>
                    <span className="font-semibold text-slate-800">{lastBackupAt ? shortDateTime(lastBackupAt) : "None"} / {drill ? (drill.met === false ? "Missed" : "Met") : "No drill"}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Break-glass access</span>
                    <span className="font-semibold text-slate-800">Independent review</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={() => router.push("/dashboard/super-admin/system-security/incidents")}>Review incident</PrimaryButton>
                  <button type="button" onClick={() => router.push(LOCKDOWN_HREF)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">
                    Request lockdown
                  </button>
                </div>
                <p className="text-[15px] text-slate-400">
                  Lockdown: confirm scope, reason, authority and helpline continuity.
                </p>
              </div>
            </Panel>

            <Panel title="Priority actions & continuity">
              <div className="space-y-2">
                <div className="divide-y divide-slate-100 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Export review</span>
                    <span className="font-semibold text-slate-800">{pendingExports.data ? `${count(records(pendingExports.data).length)} pending` : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Device verification</span>
                    <span className="font-semibold text-slate-800">{challenges.data ? `${count(records(challenges.data).length)} checks · 24h` : EMPTY}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Lockdown</span>
                    <span className="font-semibold text-slate-800">Confirmation + audit</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Human helpline</span>
                    <span className="font-semibold text-slate-800">Continuity required</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Session revocation</span>
                    <span className="font-semibold text-slate-800">Scoped and authorised</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={() => router.push("/dashboard/super-admin/system-security/incidents")}>Open alerts</PrimaryButton>
                  <button
                    type="button"
                    onClick={() => router.push("/dashboard/super-admin/system-security/sessions")}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Review sessions
                  </button>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </SuperAdminFrame>
  );
}

