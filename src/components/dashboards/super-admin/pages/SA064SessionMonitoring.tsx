"use client";

/** SA-064 — Login & Active Session Monitoring: live sessions, login events and revocation. */

import { useState } from "react";
import { Bell, CircleCheck, Network, Radio, UsersRound } from "lucide-react";
import {
  KpiRow,
  useNotice,
  KpiTile,
  PageHead,
  Panel,
  PrimaryButton,
  SuperAdminFrame,
} from "@/components/dashboards/super-admin/kit";
import { useSessions } from "@/lib/crm/useSessions";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { openReadingWindow, nowMs } from "@/lib/crm/useRecordActions";
import { useNowMinute } from "@/lib/crm/useResource";
import { EMPTY, count, records, text, type CrmRecord } from "@/lib/crm/data";
import { humanize, shortDateTime } from "@/lib/format";
import { ScreenSwitch, securityScreens } from "@/components/dashboards/super-admin/screen-switch";

type TabId = "overview" | "records" | "review" | "activity" | "reports";
type SessionStatus = "Active" | "Review" | "Revoked";

interface SessionRecord {
  id: string;
  user: string;
  device: string;
  location: string;
  lastActivity: string;
  status: SessionStatus;
  risk: string;
  mfa: string;
  ip: string;
  created: string;
  expiry: string;
  revokeScope: string;
  riskReview: string;
}



const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "records", label: "Records" },
  { id: "review", label: "Review & approvals" },
  { id: "activity", label: "Activity history" },
  { id: "reports", label: "Reports" },
];

const TREND_BUCKETS = ["00–04", "04–08", "08–12", "12–16", "16–20", "20–24"];
const istHour = (iso: string) => (new Date(iso).getUTCHours() + 5 + (new Date(iso).getUTCMinutes() + 30 >= 60 ? 1 : 0)) % 24;

const STATUS_BADGE: Record<SessionStatus, string> = {
  Active: "border border-emerald-200 bg-emerald-50 text-emerald-700",
  Review: "border border-amber-200 bg-amber-50 text-amber-700",
  Revoked: "border border-rose-200 bg-rose-50 text-rose-700",
};

export default function SA064SessionMonitoring() {
  const notice = useNotice();
  const live = useSessions("sessions",notice.show);
  const SESSIONS: SessionRecord[] = records(live.list.data).map(row => ({ id: text(row.id),user: live.userName,device: [text(row.device),text(row.browser)].join(" / "),location: EMPTY,lastActivity: shortDateTime(text(row.lastUsedAt,"")),status: "Active",risk: EMPTY,mfa: EMPTY,ip: text(row.ip),created: shortDateTime(text(row.createdAt,"")),expiry: shortDateTime(text(row.expiresAt,"")),revokeScope: "Selected session only",riskReview: EMPTY }));
  const now = useNowMinute();
  const events = useCrmQuery<CrmRecord[]>(live.can("security.view") && now ? `/security/login-events?limit=100&from=${new Date(now - 86_400_000).toISOString()}` : null);
  const eventRows = records(events.data);
  const trend = TREND_BUCKETS.map((label, i) => ({ label, value: eventRows.filter((e) => text(e.event, "") === "LOGIN_SUCCESS" && Math.floor(istHour(text(e.at, "")) / 4) === i).length }));
  const trendMax = Math.max(1, ...trend.map((t) => t.value));
  const failedToday = eventRows.filter((e) => ["LOGIN_FAILED", "ACCOUNT_LOCKED"].includes(text(e.event, ""))).length;
  const loginHistory = () => {
    const personId = text(live.person?.id ?? live.profile?.id, "");
    const mine = eventRows.filter((e) => !personId || text(e.userId, "") === personId);
    const lines = mine.map((e) => `${shortDateTime(text(e.at, ""))} · ${humanize(text(e.event, ""))}${e.reason ? ` (${text(e.reason)})` : ""} · ${text(e.ip, "")} · ${[text(e.device, ""), text(e.browser, "")].filter(Boolean).join(" / ")}`);
    const ok = openReadingWindow(`Login history · ${live.userName}`, [{ heading: `Last 24 hours · ${mine.length} event(s)`, body: lines.join("\n") || "No login events in the last 24 hours." }]);
    if (!ok) notice.show("Allow pop-ups to see the history.");
  };
  const sessionHistory = () => {
    const lines = SESSIONS.map((r) => `${r.device} · ${r.ip}\n  started ${r.created} · last used ${r.lastActivity} · expires ${r.expiry}`);
    const ok = openReadingWindow(`Sessions · ${live.userName}`, [{ heading: `${SESSIONS.length} active session(s)`, body: lines.join("\n\n") || "No active sessions." }]);
    if (!ok) notice.show("Allow pop-ups to see the sessions.");
  };
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");

  const filtered = (() => {
    const q = search.trim().toLowerCase();
    if (!q) return SESSIONS;
    return SESSIONS.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.user.toLowerCase().includes(q) ||
        r.device.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q),
    );
  })();

  const selected: SessionRecord = SESSIONS.find(row => row.id === selectedId) ?? SESSIONS[0] ?? { id: "",user: EMPTY,device: EMPTY,location: EMPTY,lastActivity: EMPTY,status: "Active",risk: EMPTY,mfa: EMPTY,ip: EMPTY,created: EMPTY,expiry: EMPTY,revokeScope: EMPTY,riskReview: EMPTY };

  return (
    <SuperAdminFrame active="system-security">
      <div className="space-y-2.5">
        <PageHead
          light
          title="Login & Active Session Monitoring"
          links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ScreenSwitch current="SA-064" screens={securityScreens} />
          </div>
        </PageHead>

        <KpiRow cols={6}>
          <KpiTile tone="blue" value={live.list.data ? count(SESSIONS.length) : EMPTY} label="Active sessions" sub={live.userName} icon={Radio} />
          <KpiTile tone="green" value={events.data ? count(failedToday) : EMPTY} label="Failed logins · 24h" sub="Failed / locked" icon={Bell} />
          <KpiTile tone="orange" value={events.data ? count(eventRows.filter((e) => text(e.event, "") === "DEVICE_VERIFIED").length) : EMPTY} label="New devices · 24h" sub="Verified by OTP" icon={CircleCheck} />
          <KpiTile tone="purple" value={events.data ? count(eventRows.filter((e) => text(e.event, "") === "DEVICE_DENIED").length) : EMPTY} label="Devices denied · 24h" sub="Login stopped" icon={UsersRound} />
          <KpiTile tone="blue" value={events.data ? count(eventRows.filter((e) => text(e.event, "") === "REFRESH_TOKEN_REUSE" || text(e.event, "") === "ACCOUNT_LOCKED").length) : EMPTY} label="Risk review" sub="Locks / token reuse" icon={Network} />
          <KpiTile tone="green" value={events.data ? count(eventRows.filter((e) => text(e.event, "") === "LOGIN_SUCCESS").length) : EMPTY} label="Logins · 24h" sub="OTP + device check" icon={Radio} />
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
            <Panel title="Login & Active Session Monitoring · register">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search records..."
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                  <button type="button" onClick={live.selectUser} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Filter</button>
                  <button type="button" disabled className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Export</button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[15px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[14px] font-semibold text-slate-600">
                        <th className="px-2 py-1.5">Session ID</th>
                        <th className="px-2 py-1.5">User</th>
                        <th className="px-2 py-1.5">Device</th>
                        <th className="px-2 py-1.5">Approx. location</th>
                        <th className="px-2 py-1.5">Last activity</th>
                        <th className="px-2 py-1.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((row) => (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedId(row.id)}
                          className={`cursor-pointer transition-colors ${
                            row.id === selected.id ? "bg-blue-50/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-2 py-1.5 font-semibold text-slate-800 whitespace-nowrap">{row.id}</td>
                          <td className="px-2 py-1.5 font-medium text-slate-700">{row.user}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.device}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.location}</td>
                          <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{row.lastActivity}</td>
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
                  <PrimaryButton disabled={!selected.id} onClick={() => notice.show(`${selected.device} · ${selected.ip} · last used ${selected.lastActivity}`)}>Review session</PrimaryButton>
                  <button type="button" disabled={!live.canRevoke(selected.id)} onClick={() => live.revoke(selected.id)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Revoke session</button>
                  <button type="button" onClick={loginHistory} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">View login history</button>
                </div>
              </div>
            </Panel>

            <Panel title="Authentication trend · 24 hours">
              <div className="space-y-2">
                <p className="text-[15px] font-medium text-slate-500">
                  {EMPTY}
                </p>
                <div className="grid grid-cols-6 items-end gap-3 pt-1">
                  {trend.map((bar) => (
                    <div key={bar.label} className="flex flex-col items-center gap-1">
                      <span className="text-[15px] font-semibold text-slate-700">{bar.value}</span>
                      <div className="w-full rounded-t-md bg-blue-600" style={{ height: `${Math.max(3, Math.round((bar.value / trendMax) * 40))}px` }} />
                      <span className="text-[15px] text-slate-500">{bar.label}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[15px]">
                  <span className="text-slate-600">Idle timeout</span>
                  <span className="font-semibold text-slate-800">Approved policy</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PrimaryButton disabled>Filter by risk</PrimaryButton>
                  <button type="button" onClick={sessionHistory} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Session history</button>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-2 lg:col-span-4">
            <Panel title={`Selected session · ${selected.id}`}>
              <div className="space-y-1.5">
                <div className="divide-y divide-slate-100 text-[14px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Risk</span>
                    <span className="font-semibold text-slate-800">{selected.risk}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">MFA</span>
                    <span className="font-semibold text-slate-800">{selected.mfa}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">IP</span>
                    <span className="font-semibold text-slate-800">{selected.ip}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Created</span>
                    <span className="font-semibold text-slate-800">{selected.created}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Session expiry</span>
                    <span className="font-semibold text-slate-800">{selected.expiry}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Revoke scope</span>
                    <span className="font-semibold text-slate-800">{selected.revokeScope}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton disabled={!selected.id} onClick={() => notice.show(`${selected.device} · ${selected.ip} · last used ${selected.lastActivity}`)}>Review session</PrimaryButton>
                  <button type="button" disabled={!live.canRevoke(selected.id)} onClick={() => live.revoke(selected.id)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Revoke session</button>
                </div>
                <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Last activity</span>
                    <span className="font-semibold text-slate-800">{selected.lastActivity}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Risk review</span>
                    <span className="font-semibold text-slate-800">{selected.riskReview}</span>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Login exceptions">
              <div className="divide-y divide-slate-100 text-[15px]">
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">New device</span>
                  <span className="font-semibold text-slate-800">{EMPTY}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Failed login</span>
                  <span className="font-semibold text-slate-800">{EMPTY}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Location</span>
                  <span className="font-semibold text-slate-800">Approximate only</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Revocation</span>
                  <span className="font-semibold text-slate-800">Invalidate server tokens</span>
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

