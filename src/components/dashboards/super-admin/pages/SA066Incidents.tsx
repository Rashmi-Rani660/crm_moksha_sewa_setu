"use client";

/** SA-066 — Security Alerts & Incident Management: the live incident register, its log and evidence. */

import { Fragment, useState } from "react";
import { authorizedRequest } from "@/lib/api/authorized";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, choose, count, EMPTY, number, records, text, type CrmRecord } from "@/lib/crm/data";
import { useDocumentUpload } from "@/lib/crm/useResource";
import { downloadCsv, openReadingWindow, useRecordActions, nowMs } from "@/lib/crm/useRecordActions";
import { humanize, shortDateTime } from "@/lib/format";
import { ArrowRight, Bell, CircleCheck, Network, Radio, UsersRound } from "lucide-react";
import {
  KpiRow,
  KpiTile,
  PageHead,
  Panel,
  PrimaryButton,
  SuperAdminFrame,
  useNotice,
} from "@/components/dashboards/super-admin/kit";
import { ScreenSwitch, securityScreens } from "@/components/dashboards/super-admin/screen-switch";

type TabId = "overview" | "records" | "review" | "activity" | "reports";
type IncidentStatus = "Open" | "Contained" | "Resolved" | "Closed";
type IncidentFilter = "All" | IncidentStatus;

interface IncidentRecord {
  id: string;
  severity: "Critical" | "High" | "Medium" | "Low";
  source: string;
  owner: string;
  containment: string;
  status: IncidentStatus;
  detected: string;
  affectedScope: string;
  evidence: string;
  nextAction: string;
  notification: string;
  age: string;
  responseTarget: string;
  /** the API record the actions work on */
  raw: CrmRecord;
}

const STATUS_OF: Record<string, IncidentStatus> = { OPEN: "Open", CONTAINED: "Contained", RESOLVED: "Resolved", CLOSED: "Closed" };
const NEXT_ACTION: Record<string, string> = { OPEN: "Contain and investigate", CONTAINED: "Investigate and resolve", RESOLVED: "Independent closure review", CLOSED: "No action" };
const NEXT_SEVERITY: Record<string, string | undefined> = { LOW: "MEDIUM", MEDIUM: "HIGH", HIGH: "CRITICAL" };
const FILTER_CYCLE: IncidentFilter[] = ["All", "Open", "Contained", "Resolved", "Closed"];
const KINDS = [
  { name: "SECURITY", label: "Security (access, accounts, devices)" },
  { name: "DATA_BREACH", label: "Data breach (personal data exposed)" },
  { name: "SAFETY", label: "Safety (people in the field)" },
  { name: "OPERATIONAL", label: "Operational" },
  { name: "SYSTEM", label: "System / outage" },
];
const SEVERITIES = [{ name: "CRITICAL", label: "Critical" }, { name: "HIGH", label: "High" }, { name: "MEDIUM", label: "Medium" }, { name: "LOW", label: "Low" }];

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "records", label: "Records" },
  { id: "review", label: "Review & approvals" },
  { id: "activity", label: "Activity history" },
  { id: "reports", label: "Reports" },
];

const TIMELINE_STEPS: { label: string; tone: "blue" | "green" }[] = [
  { label: "Detect", tone: "blue" },
  { label: "Assess", tone: "green" },
  { label: "Contain", tone: "blue" },
  { label: "Investigate", tone: "green" },
  { label: "Recover", tone: "blue" },
  { label: "Validate", tone: "green" },
  { label: "Close", tone: "blue" },
];

const STATUS_BADGE: Record<IncidentStatus, string> = {
  Open: "border border-rose-200 bg-rose-50 text-rose-700",
  Contained: "border border-amber-200 bg-amber-50 text-amber-700",
  Resolved: "border border-sky-200 bg-sky-50 text-sky-700",
  Closed: "border border-emerald-200 bg-emerald-50 text-emerald-700",
};

export default function SA066Incidents() {
  const notice = useNotice();
  const act = useRecordActions(notice.show);
  const { can } = act;
  const upload = useDocumentUpload(notice.show, can("security.manage"));
  const incidents = useCrmQuery<CrmRecord[]>(can("security.view") ? "/security/incidents?limit=100" : null);
  const users = useCrmQuery<CrmRecord[]>(can("users.view") ? "/users?limit=100" : null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<IncidentFilter>("All");

  const names = new Map(records(users.data).map((u) => [text(u.id, ""), text(u.name)]));
  const rows = records(incidents.data);
  const hoursOpen = (i: CrmRecord) => Math.max(0, Math.round((nowMs() - new Date(text(i.createdAt, "")).getTime()) / 3_600_000));
  const liveIncidents: IncidentRecord[] = rows.map((i) => {
    const severity = text(i.severity, "");
    const status = text(i.status, "");
    const log = records(i.log);
    const lastLog = log.at(-1);
    const ownerId = text(i.ownerId, "");
    return {
      id: text(i.incidentNo ?? i.id),
      severity: severity === "CRITICAL" ? "Critical" : severity === "HIGH" ? "High" : severity === "LOW" ? "Low" : "Medium",
      source: `${humanize(text(i.kind, ""))} · ${humanize(text(at(i, "source.kind"), "manual"))}`,
      owner: ownerId ? names.get(ownerId) ?? "Assigned" : "Unassigned",
      containment: lastLog ? text(lastLog.note) : "Not recorded yet",
      status: STATUS_OF[status] ?? "Open",
      detected: shortDateTime(text(i.createdAt, "")),
      affectedScope: text(at(i, "centre.name"), "Organisation-wide"),
      evidence: `${log.length} log entr${log.length === 1 ? "y" : "ies"} · documents in vault`,
      nextAction: NEXT_ACTION[status] ?? humanize(status),
      notification: text(i.kind, "") === "DATA_BREACH" ? "Assess breach-notification duty" : "Internal security",
      age: status === "CLOSED" ? `Closed ${shortDateTime(text(i.closedAt, ""))}` : `${hoursOpen(i)} h open`,
      responseTarget: `${humanize(severity)} severity`,
      raw: i,
    };
  });

  const q = search.trim().toLowerCase();
  const filtered = liveIncidents.filter(
    (r) =>
      (filter === "All" || r.status === filter) &&
      (!q || r.id.toLowerCase().includes(q) || r.source.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q) || r.severity.toLowerCase().includes(q)),
  );

  const selectedRow = liveIncidents.find((r) => r.id === selectedId) ?? filtered[0] ?? liveIncidents[0];
  const selected: IncidentRecord =
    selectedRow ?? { id: EMPTY, severity: "Medium", source: EMPTY, owner: EMPTY, containment: EMPTY, status: "Open", detected: EMPTY, affectedScope: EMPTY, evidence: EMPTY, nextAction: EMPTY, notification: EMPTY, age: EMPTY, responseTarget: EMPTY, raw: {} };
  const rec = selectedRow?.raw;
  const recId = text(rec?.id, "");
  const recStatus = text(rec?.status, "");
  const isOpen = recStatus === "OPEN" || recStatus === "CONTAINED";
  const timeline = records(rec?.log).slice(-3);

  /* ---- live figures ---- */
  const open = rows.filter((i) => ["OPEN", "CONTAINED"].includes(text(i.status, "")));
  const bars = (["CRITICAL", "HIGH", "MEDIUM"] as const).map((s) => ({ label: humanize(s), value: open.filter((i) => text(i.severity, "") === s || (s === "MEDIUM" && text(i.severity, "") === "LOW")).length }));
  const barMax = Math.max(1, ...bars.map((b) => b.value));
  const closedThisMonth = rows.filter((i) => text(i.status, "") === "CLOSED" && text(i.closedAt, "").slice(0, 7) === new Date().toISOString().slice(0, 7)).length;

  /* ---- actions ---- */
  const canManage = can("security.manage") && !act.busy;
  const cycleFilter = () => setFilter((f) => FILTER_CYCLE[(FILTER_CYCLE.indexOf(f) + 1) % FILTER_CYCLE.length]);
  const exportRegister = () => {
    if (!filtered.length) return notice.show("Nothing to export in this view.");
    downloadCsv(
      `incidents-${new Date().toISOString().slice(0, 10)}`,
      ["Incident", "Severity", "Source", "Owner", "Latest containment", "Status", "Detected", "Scope", "Age"],
      filtered.map((r) => [r.id, r.severity, r.source, r.owner, r.containment, r.status, r.detected, r.affectedScope, r.age]),
    );
  };
  /** Open incident (register): raise a new incident */
  const raiseIncident = async () => {
    const kind = choose(KINDS, "Kind of incident", "label");
    if (!kind) return;
    const severity = choose(SEVERITIES, "Severity", "label");
    if (!severity) return;
    const title = act.ask("Short title:", 2);
    if (!title) return;
    const description = act.ask("What happened? (who / what / where)", 2);
    if (!description) return;
    const created = await act.post("/security/incidents", { kind: text(kind.name), severity: text(severity.name), title, description }, "Incident opened.");
    if (created?.incidentNo) setSelectedId(text(created.incidentNo));
  };
  /** Open incident (selected): the full record with its log */
  const viewIncident = () => {
    if (!rec) return notice.show("Select an incident in the register first.");
    const log = records(rec.log).map((l) => `${shortDateTime(text(l.at, ""))} · ${text(l.by)}${l.status ? ` · ${humanize(text(l.status, ""))}` : ""}\n  ${text(l.note)}`);
    const closure = rec.rootCause ? `\n\nRoot cause: ${text(rec.rootCause)}\nPreventive action: ${text(rec.preventiveAction)}` : "";
    const ok = openReadingWindow(`${selected.id} · ${text(rec.title)}`, [
      { heading: `${selected.severity} · ${selected.status} · ${selected.source}`, body: `${text(rec.description)}${closure}` },
      { heading: "Response log", body: log.length ? log.join("\n\n") : "No log entries yet." },
    ]);
    if (!ok) notice.show("Allow pop-ups to open the incident.");
  };
  /** Escalate: raise the severity one level and log the reason */
  const escalate = async () => {
    const version = act.versionOf(rec);
    if (version === undefined) return;
    const current = text(rec?.severity, "");
    const next = NEXT_SEVERITY[current];
    if (!next) return notice.show("The incident is already at the highest severity.");
    const reason = act.ask(`Escalate ${selected.id} from ${humanize(current)} to ${humanize(next)} — why? (at least 5 characters)`, 5);
    if (!reason) return;
    const updated = await act.post(`/security/incidents/${recId}`, { version, severity: next }, `Severity raised to ${humanize(next)}.`, "PATCH");
    const v = number(updated?.version);
    if (v !== undefined) await act.post(`/security/incidents/${recId}/log`, { version: v, note: `Escalated ${humanize(current)} → ${humanize(next)}: ${reason}` }, "Escalation logged.");
  };
  /** Record containment: a log entry that moves the incident to CONTAINED */
  const recordContainment = async () => {
    const version = act.versionOf(rec);
    if (version === undefined) return;
    if (recStatus !== "OPEN") return notice.show(recStatus === "CONTAINED" ? "Containment is already recorded. Add progress through the incident log." : "Only an open incident can be contained.");
    const note = act.ask("What was done to contain it?", 2);
    if (!note) return;
    await act.post(`/security/incidents/${recId}/log`, { version, note, status: "CONTAINED" }, "Containment recorded.");
  };
  /** Response timers: open incidents, oldest first, with their age */
  const responseTimers = () => {
    const list = open
      .slice()
      .sort((x, y) => text(x.createdAt, "").localeCompare(text(y.createdAt, "")))
      .map((i) => `${text(i.incidentNo)} · ${humanize(text(i.severity, ""))} · ${humanize(text(i.status, ""))} · open ${hoursOpen(i)} h\n  ${text(i.title)}`);
    const ok = openReadingWindow("Incident response timers", [{ heading: `${open.length} open incident(s), oldest first`, body: list.join("\n\n") || "No open incidents." }]);
    if (!ok) notice.show("Allow pop-ups to see the timers.");
  };
  /** Evidence vault: the incident's documents, and upload of new evidence */
  const evidenceVault = async () => {
    if (!recId) return notice.show("Select an incident in the register first.");
    try {
      const docs = records((await authorizedRequest<CrmRecord[]>(`/security/incidents/${recId}/documents`)).data);
      const lines = docs.map((d) => `${text(d.fileName ?? d.name ?? d.title)} · ${humanize(text(d.docType ?? d.type, ""))} · ${shortDateTime(text(d.createdAt ?? d.uploadedAt, ""))}`);
      const wantUpload = window.confirm(`${selected.id} has ${docs.length} evidence document(s):\n\n${lines.join("\n") || "None yet."}\n\nUpload new evidence now?`);
      if (wantUpload) {
        if (!can("security.manage")) return notice.show("You do not have permission to upload evidence.");
        upload.pick(`/security/incidents/${recId}/documents`);
      }
    } catch (err) {
      notice.show(err instanceof Error ? err.message : "The evidence could not be loaded.");
    }
  };

  return (
    <SuperAdminFrame active="system-security">
      <div className="space-y-2.5">
        <PageHead
          light
          title="Security Alerts & Incident Management"
          links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ScreenSwitch current="SA-066" screens={securityScreens} />
          </div>
        </PageHead>

        <KpiRow cols={6}>
          <KpiTile tone="red" value={count(liveIncidents.filter((i) => i.severity === "Critical").length)} label="Critical" sub="Live register" icon={Radio} />
          <KpiTile tone="green" value={count(liveIncidents.filter((i) => i.severity === "High").length)} label="High" sub="Live register" icon={Bell} />
          <KpiTile tone="orange" value={count(liveIncidents.filter((i) => i.status === "Open").length)} label="Not yet contained" sub="Live register" icon={CircleCheck} />
          <KpiTile tone="purple" value={count(liveIncidents.filter((i) => i.status === "Contained").length)} label="Contained" sub="Live register" icon={UsersRound} />
          <KpiTile tone="blue" value={count(open.length)} label="Open incidents" sub="Live register" icon={Network} />
          <KpiTile tone="green" value={count(closedThisMonth)} label="Closed this month" sub="Live register" icon={Radio} />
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
            <Panel title="Security Alerts & Incident Management · register">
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
                        <th className="px-2 py-1.5">Incident ID</th>
                        <th className="px-2 py-1.5">Severity</th>
                        <th className="px-2 py-1.5">Detection source</th>
                        <th className="px-2 py-1.5">Owner</th>
                        <th className="px-2 py-1.5">Containment</th>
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
                          <td className="px-2 py-1.5 text-slate-600">{row.severity}</td>
                          <td className="px-2 py-1.5 font-medium text-slate-700">{row.source}</td>
                          <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{row.owner}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.containment}</td>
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
                  <PrimaryButton onClick={raiseIncident} disabled={!canManage}>Open incident</PrimaryButton>
                  <button type="button" onClick={escalate} disabled={!canManage || !isOpen} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Escalate</button>
                  <button type="button" onClick={recordContainment} disabled={!canManage || recStatus !== "OPEN"} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Record containment</button>
                </div>
              </div>
            </Panel>

            <Panel title="Incident response timeline">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-100 bg-slate-50/60 p-1.5">
                  {TIMELINE_STEPS.map((step, idx) => (
                    <Fragment key={step.label}>
                      <div
                        className={`min-w-[68px] flex-1 rounded-lg border px-2 py-1.5 text-center text-[15px] font-semibold ${
                          step.tone === "green"
                            ? "border-emerald-200 bg-emerald-50/80 text-slate-700"
                            : "border-blue-200 bg-blue-50/80 text-slate-700"
                        }`}
                      >
                        {step.label}
                      </div>
                      {idx < TIMELINE_STEPS.length - 1 && (
                        <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
                      )}
                    </Fragment>
                  ))}
                </div>
                <div className="divide-y divide-slate-100 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">{selected.detected} · {selected.id}</span>
                    <span className="font-semibold text-slate-800">{text(rec?.title, "No incident selected")}</span>
                  </div>
                  {timeline.map((l, idx) => (
                    <div key={`${text(l.at, "")}-${idx}`} className="flex items-center justify-between gap-3 py-1.5">
                      <span className="whitespace-nowrap text-slate-600">{shortDateTime(text(l.at, ""))}</span>
                      <span className="text-right font-semibold text-slate-800">{text(l.note)}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Closure gate</span>
                    <span className="font-semibold text-slate-800">Independent validation required</span>
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-2 lg:col-span-4">
            <Panel title={`Selected incident · ${selected.id}`}>
              <div className="space-y-1.5">
                <div className="divide-y divide-slate-100 text-[14px]">
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Detected</span>
                    <span className="font-semibold text-slate-800">{selected.detected}</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Affected scope</span>
                    <span className="font-semibold text-slate-800">{selected.affectedScope}</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Owner</span>
                    <span className="font-semibold text-slate-800">{selected.owner}</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Evidence</span>
                    <span className="font-semibold text-slate-800">{selected.evidence}</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Next action</span>
                    <span className="font-semibold text-slate-800">{selected.nextAction}</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Notification</span>
                    <span className="font-semibold text-slate-800">{selected.notification}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <PrimaryButton onClick={viewIncident}>Open incident</PrimaryButton>
                  <button type="button" onClick={escalate} disabled={!canManage || !isOpen} className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Escalate</button>
                </div>
                <div className="divide-y divide-slate-100 border-t border-slate-100 pt-0.5 text-[14px]">
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Age at snapshot</span>
                    <span className="font-semibold text-slate-800">{selected.age}</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Response target</span>
                    <span className="font-semibold text-slate-800">{selected.responseTarget}</span>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Incident severity & response">
              <div className="space-y-1.5">
                <p className="text-[15px] font-medium text-slate-500">
                  Open incidents · {open.length}
                </p>
                <div className="grid grid-cols-3 items-end gap-4">
                  {bars.map((bar) => (
                    <div key={bar.label} className="flex flex-col items-center gap-0.5">
                      <span className="text-[15px] font-semibold text-slate-700">{bar.value}</span>
                      <div className="w-full rounded-t-md bg-blue-600" style={{ height: `${Math.max(4, Math.round((bar.value / barMax) * 28))}px` }} />
                      <span className="text-[15px] text-slate-500">{bar.label}</span>
                    </div>
                  ))}
                </div>
                <div className="divide-y divide-slate-100 border-t border-slate-100 pt-0.5 text-[14px]">
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-600">Critical queue</span>
                    <span className="font-semibold text-slate-800">{count(bars[0].value)} · review immediately</span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-600">Notifications</span>
                    <span className="font-semibold text-slate-800">Assess applicable obligations</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <PrimaryButton onClick={responseTimers}>Response timers</PrimaryButton>
                  <button type="button" onClick={evidenceVault} className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Evidence vault</button>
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

