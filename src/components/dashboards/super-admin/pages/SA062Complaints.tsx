"use client";

/** SA-062 — Complaints & Grievances: the live complaint register and its actions. */

import { Fragment, useState } from "react";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, records, text, type CrmRecord } from "@/lib/crm/data";
import { downloadCsv, useRecordActions, nowMs } from "@/lib/crm/useRecordActions";
import { humanize, shortDateTime } from "@/lib/format";
import {
  ArrowRight,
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
  useNotice,
} from "@/components/dashboards/super-admin/kit";
import { ScreenSwitch, knowledgeScreens } from "@/components/dashboards/super-admin/screen-switch";

type TabId = "overview" | "records" | "review" | "activity" | "reports";
type GrievanceStatus = "Overdue" | "Open" | "In review" | "Awaiting reply" | "Closed";
type RegisterFilter = "All" | "Open" | "Overdue" | "In review" | "Awaiting reply" | "Closed" | "Urgent" | "Confidential";

interface GrievanceRecord {
  id: string;
  category: string;
  relatedCase: string;
  owner: string;
  priority: "High" | "Urgent" | "Normal";
  status: GrievanceStatus;
  received: string;
  slaRemaining: string;
  escalation: string;
  contact: string;
  nextAction: string;
  /** the API record (id, version, status …) the actions work on */
  raw: CrmRecord;
}

const FILTER_CYCLE: RegisterFilter[] = ["All", "Open", "Overdue", "In review", "Awaiting reply", "Closed"];
const NEXT_ACTION: Record<string, string> = {
  NEW: "Acknowledge and assign",
  ACKNOWLEDGED: "Start investigation",
  INVESTIGATING: "Add resolution",
  REOPENED: "Re-investigate",
  RESOLVED: "Close with complainant feedback",
  CLOSED: "No action",
};
/** Complaints that stay in the restricted queue: about staff, or about personal data */
const isConfidential = (c: CrmRecord) => text(at(c, "against.kind"), "") === "STAFF" || text(c.category, "") === "DATA_PRIVACY";
const AGE_BUCKETS = [
  { label: "< 1 day", max: 1 },
  { label: "1–2 days", max: 3 },
  { label: "3–7 days", max: 8 },
  { label: "> 7 days", max: Infinity },
];

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "records", label: "Records" },
  { id: "review", label: "Review & approvals" },
  { id: "activity", label: "Activity history" },
  { id: "reports", label: "Reports" },
];

const PIPELINE_STEPS: { label: string; tone: "blue" | "green" }[] = [
  { label: "Receive", tone: "blue" },
  { label: "Acknowledge", tone: "green" },
  { label: "Investigate", tone: "blue" },
  { label: "Resolve", tone: "green" },
  { label: "Confirm", tone: "blue" },
];

const STATUS_BADGE: Record<GrievanceStatus, string> = {
  Overdue: "border border-rose-200 bg-rose-50 text-rose-700",
  Open: "border border-sky-200 bg-sky-50 text-sky-700",
  "In review": "border border-sky-200 bg-sky-50 text-sky-700",
  "Awaiting reply": "border border-amber-200 bg-amber-50 text-amber-700",
  Closed: "border border-emerald-200 bg-emerald-50 text-emerald-700",
};

export default function SA062Complaints() {
  const notice = useNotice();
  const act = useRecordActions(notice.show);
  const { can } = act;
  const complaints = useCrmQuery<CrmRecord[]>(can("complaints.view") ? "/complaints?limit=100" : null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<RegisterFilter>("All");

  const rows = records(complaints.data);
  const liveGrievances: GrievanceRecord[] = rows.map((c) => {
    const status = text(c.status, "");
    const mappedStatus: GrievanceStatus =
      c.overdue === true ? "Overdue" : status === "INVESTIGATING" ? "In review" : status === "RESOLVED" ? "Awaiting reply" : status === "CLOSED" ? "Closed" : "Open";
    const severity = text(c.severity, "");
    return {
      id: text(c.complaintNo ?? c.id),
      category: humanize(text(c.category, "")),
      relatedCase: text(at(c, "link.reference")),
      owner: text(at(c, "assignee.name"), "Unassigned"),
      priority: severity === "CRITICAL" ? "Urgent" : severity === "HIGH" ? "High" : "Normal",
      status: mappedStatus,
      received: shortDateTime(text(c.createdAt, "")),
      slaRemaining: c.dueAt ? `${c.overdue ? "Overdue since" : "Due"} ${shortDateTime(text(c.dueAt, ""))}` : EMPTY,
      escalation: humanize(severity) || EMPTY,
      contact: at(c, "complainant.anonymous") === true ? "Anonymous" : text(at(c, "complainant.mobileMasked") ?? at(c, "complainant.name")),
      nextAction: NEXT_ACTION[status] ?? humanize(status),
      raw: c,
    };
  });

  const q = search.trim().toLowerCase();
  const filtered = liveGrievances.filter((r) => {
    if (filter === "Urgent" && !(r.priority === "Urgent" || r.status === "Overdue")) return false;
    if (filter === "Confidential" && !isConfidential(r.raw)) return false;
    if (filter !== "All" && filter !== "Urgent" && filter !== "Confidential" && r.status !== filter) return false;
    return (
      !q ||
      r.id.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.relatedCase.toLowerCase().includes(q) ||
      r.owner.toLowerCase().includes(q) ||
      r.status.toLowerCase().includes(q)
    );
  });

  const selectedRow = liveGrievances.find((r) => r.id === selectedId) ?? filtered[0] ?? liveGrievances[0];
  const selected =
    selectedRow ?? { id: EMPTY, category: EMPTY, relatedCase: EMPTY, owner: EMPTY, priority: "Normal" as const, status: "Open" as GrievanceStatus, received: EMPTY, slaRemaining: EMPTY, escalation: EMPTY, contact: EMPTY, nextAction: EMPTY, raw: {} };
  const rec = selectedRow?.raw;
  const recId = text(rec?.id, "");
  const isOpen = ["NEW", "ACKNOWLEDGED", "INVESTIGATING", "REOPENED"].includes(text(rec?.status, ""));

  /* ---- live side-panel figures ---- */
  const open = rows.filter((c) => ["NEW", "ACKNOWLEDGED", "INVESTIGATING", "REOPENED"].includes(text(c.status, "")));
  const urgentCount = liveGrievances.filter((r) => r.priority === "Urgent" && r.status !== "Closed").length;
  const overdueCount = liveGrievances.filter((r) => r.status === "Overdue").length;
  const unacknowledgedUrgent = rows.filter((c) => text(c.status, "") === "NEW" && text(c.severity, "") === "CRITICAL").length;
  const confidentialOpen = open.filter(isConfidential).length;
  const ageDays = (c: CrmRecord) => (nowMs() - new Date(text(c.createdAt, "")).getTime()) / 86_400_000;
  const ageing = AGE_BUCKETS.map((b, i) => ({
    label: b.label,
    value: open.filter((c) => ageDays(c) < b.max && (i === 0 || ageDays(c) >= AGE_BUCKETS[i - 1].max)).length,
  }));
  const ageingMax = Math.max(1, ...ageing.map((a) => a.value));

  /* ---- actions ---- */
  const cycleFilter = () => setFilter((f) => FILTER_CYCLE[(FILTER_CYCLE.indexOf(f as RegisterFilter) + 1) % FILTER_CYCLE.length] ?? "All");
  const exportRegister = () => {
    if (!filtered.length) return notice.show("Nothing to export in this view.");
    downloadCsv(
      `complaints-${new Date().toISOString().slice(0, 10)}`,
      ["Complaint ID", "Category", "Related case", "Owner", "Priority", "Status", "Received", "SLA", "Contact"],
      filtered.map((r) => [r.id, r.category, r.relatedCase, r.owner, r.priority, r.status, r.received, r.slaRemaining, r.contact]),
    );
  };
  const assign = async () => {
    const version = act.versionOf(rec);
    if (version === undefined) return;
    const person = await act.pick("/users?status=ACTIVE&limit=100", `Assign ${selected.id} to`);
    if (!person) return;
    await act.post(`/complaints/${recId}/assign`, { version, assigneeId: text(person.id, "") }, `Assigned to ${text(person.name)}.`);
  };
  const escalate = async () => {
    const version = act.versionOf(rec);
    if (version === undefined) return;
    const reason = act.ask(`Why escalate ${selected.id}? (at least 5 characters)`, 5);
    if (!reason) return;
    await act.post(`/complaints/${recId}/escalate`, { version, reason }, "Complaint escalated.");
  };
  const addResolution = async () => {
    let version = act.versionOf(rec);
    if (version === undefined) return;
    if (text(rec?.status, "") !== "INVESTIGATING") {
      const note = act.ask("An investigation note is needed before resolving. What was found?", 2);
      if (!note) return;
      const updated = await act.post(`/complaints/${recId}/investigation`, { version, note }, "Investigation note added.");
      version = typeof updated?.version === "number" ? updated.version : undefined;
      if (version === undefined) return;
    }
    const summary = act.ask("Resolution summary:", 2);
    if (!summary) return;
    const action = act.ask("Action taken:", 2);
    if (!action) return;
    await act.post(`/complaints/${recId}/resolve`, { version, summary, action }, "Resolution recorded.");
  };
  const reviewUrgent = () => {
    setFilter("Urgent");
    setActiveTab("records");
  };
  const confidentialQueue = () => {
    setFilter("Confidential");
    setActiveTab("records");
  };
  const canAssign = can("complaints.assign") && isOpen && !act.busy;
  const canEdit = can("complaints.edit") && isOpen && !act.busy;

  return (
    <SuperAdminFrame active="knowledge-base">
      <div className="space-y-2.5">
        <PageHead
          light
          title="Complaints & Grievances"
          links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ScreenSwitch current="SA-062" screens={knowledgeScreens} />
          </div>
        </PageHead>

        <KpiRow cols={6}>
          <KpiTile tone="blue" value={count(liveGrievances.filter((r) => r.status === "Open").length)} label="Open complaints" sub="Live register" icon={Radio} />
          <KpiTile tone="green" value={count(liveGrievances.filter((r) => r.priority === "Urgent").length)} label="Urgent" sub="Live register" icon={Bell} />
          <KpiTile tone="red" value={count(liveGrievances.filter((r) => r.status === "Overdue").length)} label="Overdue" sub="Live register" icon={CircleCheck} />
          <KpiTile tone="purple" value={count(records(complaints.data).filter((c) => /resolved|closed/i.test(text(c.status))).length)} label="Resolved this month" sub="Live register" icon={UsersRound} />
          <KpiTile tone="blue" value={count(liveGrievances.filter((r) => r.status === "Awaiting reply").length)} label="Awaiting reply" sub="Live register" icon={Network} />
          <KpiTile tone="green" value={count(records(complaints.data).filter((c) => /reopened/i.test(text(c.status))).length)} label="Reopened" sub="Live register" icon={Radio} />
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
            <Panel title="Complaints & Grievances · register">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search records..."
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                  <button type="button" onClick={cycleFilter} title="Change the status shown" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">
                    Filter: {filter}
                  </button>
                  <button type="button" onClick={exportRegister} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">
                    Export
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[15px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[14px] font-semibold text-slate-600">
                        <th className="px-2 py-1.5">Complaint ID</th>
                        <th className="px-2 py-1.5">Category</th>
                        <th className="px-2 py-1.5">Related case</th>
                        <th className="px-2 py-1.5">Owner</th>
                        <th className="px-2 py-1.5">Priority</th>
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
                          <td className="px-2 py-1.5 font-medium text-slate-700">{row.category}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.relatedCase}</td>
                          <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{row.owner}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.priority}</td>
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
                  <PrimaryButton onClick={assign} disabled={!canAssign}>Assign complaint</PrimaryButton>
                  <button type="button" onClick={escalate} disabled={!canEdit} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
                    Escalate
                  </button>
                  <button type="button" onClick={addResolution} disabled={!canEdit} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
                    Add resolution
                  </button>
                </div>
              </div>
            </Panel>

            <Panel title="Resolution & ageing">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50/60 p-1.5">
                  {PIPELINE_STEPS.map((step, idx) => (
                    <Fragment key={step.label}>
                      <div
                        className={`min-w-[84px] flex-1 rounded-lg border px-2.5 py-1.5 text-center text-[14px] font-semibold ${
                          step.tone === "green"
                            ? "border-emerald-200 bg-emerald-50/80 text-slate-700"
                            : "border-blue-200 bg-blue-50/80 text-slate-700"
                        }`}
                      >
                        {step.label}
                      </div>
                      {idx < PIPELINE_STEPS.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                    </Fragment>
                  ))}
                </div>

                <div>
                  <p className="mb-1.5 text-[15px] font-medium text-slate-500">
                    Open complaint age · {open.length} open
                  </p>
                  <div className="grid grid-cols-4 items-end gap-3 pt-1">
                    {ageing.map((bar) => (
                      <div key={bar.label} className="flex flex-col items-center gap-1">
                        <span className="text-[15px] font-semibold text-slate-700">{bar.value}</span>
                        <div className="w-full rounded-t-md bg-blue-600" style={{ height: `${Math.max(4, Math.round((bar.value / ageingMax) * 40))}px` }} />
                        <span className="text-[15px] text-slate-500">{bar.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-2.5 lg:col-span-4">
            <Panel title={`Selected grievance · ${selected.id}`}>
              <div className="space-y-2.5">
                <div className="divide-y divide-slate-100 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Received</span>
                    <span className="font-semibold text-slate-800">{selected.received}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">SLA remaining</span>
                    <span className="font-semibold text-slate-800">{selected.slaRemaining}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Responsible admin</span>
                    <span className="font-semibold text-slate-800">{selected.owner}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Escalation</span>
                    <span className="font-semibold text-slate-800">{selected.escalation}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Contact</span>
                    <span className="font-semibold text-slate-800">{selected.contact}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Next action</span>
                    <span className="font-semibold text-slate-800">{selected.nextAction}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={assign} disabled={!canAssign}>Assign complaint</PrimaryButton>
                  <button type="button" onClick={escalate} disabled={!canEdit} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
                    Escalate
                  </button>
                </div>
              </div>
            </Panel>

            <Panel title="Priority & confidentiality">
              <div className="space-y-2.5">
                <div className="divide-y divide-slate-100 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Urgent / overdue</span>
                    <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[15px] font-semibold text-rose-700">
                      {count(urgentCount)} / {count(overdueCount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Unacknowledged urgent</span>
                    <span className="font-semibold text-slate-800">{count(unacknowledgedUrgent)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Confidential complaints</span>
                    <span className="font-semibold text-slate-800">{count(confidentialOpen)} open · restricted</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Appeal / reopening</span>
                    <span className="font-semibold text-slate-800">Reason and independent review</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Closure</span>
                    <span className="font-semibold text-slate-800">Evidence + family feedback</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={reviewUrgent}>Review urgent</PrimaryButton>
                  <button type="button" onClick={confidentialQueue} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">
                    Confidential queue
                  </button>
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

