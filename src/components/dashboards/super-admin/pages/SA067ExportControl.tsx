"use client";

/** SA-067 — Data Access & Export Control: export requests, their approval, masked preview and download audit. */

import { Fragment, useState } from "react";
import { authorizedRequest } from "@/lib/api/authorized";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, records, text, type CrmRecord } from "@/lib/crm/data";
import { downloadCsv, openReadingWindow, useRecordActions } from "@/lib/crm/useRecordActions";
import { humanize, shortDate, shortDateTime } from "@/lib/format";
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
type ExportStatus = "Review" | "Approved" | "Downloaded" | "Denied" | "Expired";
type ExportFilter = "All" | ExportStatus;

interface ExportRecord {
  id: string;
  user: string;
  scope: string;
  purpose: string;
  approver: string;
  status: ExportStatus;
  classification: string;
  allowedFields: string;
  excluded: string;
  maskedLines: string[];
  expiry: string;
  /** the API record the actions work on */
  raw: CrmRecord;
}

const STATUS_OF: Record<string, ExportStatus> = {
  PENDING_APPROVAL: "Review",
  APPROVED: "Approved",
  DOWNLOADED: "Downloaded",
  REJECTED: "Denied",
  CANCELLED: "Denied",
  EXPIRED: "Expired",
};
const FILTER_CYCLE: ExportFilter[] = ["All", "Review", "Approved", "Downloaded", "Denied", "Expired"];

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "records", label: "Records" },
  { id: "review", label: "Review & approvals" },
  { id: "activity", label: "Activity history" },
  { id: "reports", label: "Reports" },
];

const PIPELINE_STEPS: { label: string; tone: "blue" | "green" }[] = [
  { label: "Request", tone: "blue" },
  { label: "Validate", tone: "green" },
  { label: "Approve", tone: "blue" },
  { label: "Download", tone: "green" },
  { label: "Expire", tone: "blue" },
];

const STATUS_BADGE: Record<ExportStatus, string> = {
  Review: "border border-amber-200 bg-amber-50 text-amber-700",
  Approved: "border border-emerald-200 bg-emerald-50 text-emerald-700",
  Denied: "border border-rose-200 bg-rose-50 text-rose-700",
  Downloaded: "border border-sky-200 bg-sky-50 text-sky-700",
  Expired: "border border-slate-200 bg-slate-50 text-slate-600",
};

export default function SA067ExportControl() {
  const notice = useNotice();
  const act = useRecordActions(notice.show);
  const { can, profile } = act;
  const exportsQuery = useCrmQuery<CrmRecord[]>(can("reports.view") ? "/exports?limit=100" : null);
  const users = useCrmQuery<CrmRecord[]>(can("users.view") ? "/users?limit=100" : null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<ExportFilter>("All");
  const [preview, setPreview] = useState<CrmRecord | null>(null);

  const names = new Map(records(users.data).map((u) => [text(u.id, ""), text(u.name)]));
  const rows = records(exportsQuery.data);
  const liveExports: ExportRecord[] = rows.map((e) => {
    const status = text(e.status, "");
    const personal = e.includePersonalData === true;
    const from = text(at(e, "filters.from"), "");
    const to = text(at(e, "filters.to"), "");
    return {
      id: text(e.requestNo ?? e.id),
      user: names.get(text(e.requestedBy, "")) ?? (text(e.requestedBy, "") === profile?.id ? "You" : "Staff member"),
      scope: `${humanize(text(e.dataset, ""))}${from || to ? ` · ${from ? shortDate(from) : "start"} – ${to ? shortDate(to) : "today"}` : ""}`,
      purpose: text(e.purpose),
      approver: "Super Admin",
      status: STATUS_OF[status] ?? "Review",
      classification: personal ? "Restricted · personal data requested" : "Confidential · masked",
      allowedFields: "",
      excluded: personal ? "Nothing masked (if approved)" : "Names masked · mobiles shortened",
      maskedLines: [],
      expiry: status === "APPROVED" ? `${shortDateTime(text(e.expiresAt, ""))} · one download` : status === "DOWNLOADED" ? `Downloaded ${shortDateTime(text(e.downloadedAt, ""))}` : humanize(status),
      raw: e,
    };
  });

  const q = search.trim().toLowerCase();
  const filtered = liveExports.filter(
    (r) =>
      (filter === "All" || r.status === filter) &&
      (!q || r.id.toLowerCase().includes(q) || r.user.toLowerCase().includes(q) || r.scope.toLowerCase().includes(q) || r.purpose.toLowerCase().includes(q)),
  );

  const selectedRow = liveExports.find((r) => r.id === selectedId) ?? filtered[0] ?? liveExports[0];
  const previewForSelected = preview && selectedRow && text(preview.requestNo, "") === selectedRow.id ? preview : null;
  const selected: ExportRecord = selectedRow
    ? {
        ...selectedRow,
        allowedFields: previewForSelected ? (previewForSelected.columns as string[]).join(", ") || EMPTY : "Use “Preview masked fields”",
        maskedLines: previewForSelected
          ? records(previewForSelected.sample).slice(0, 3).map((r) => Object.values(r).slice(0, 4).map((v) => text(v, "")).join(" · "))
          : [],
      }
    : { id: EMPTY, user: EMPTY, scope: EMPTY, purpose: EMPTY, approver: EMPTY, status: "Review", classification: EMPTY, allowedFields: EMPTY, excluded: EMPTY, maskedLines: [], expiry: EMPTY, raw: {} };
  const rec = selectedRow?.raw;
  const recId = text(rec?.id, "");
  const recStatus = text(rec?.status, "");

  /* ---- live figures ---- */
  const reviewDue = rows.filter((e) => text(e.status, "") === "PENDING_APPROVAL").length;
  const denied = rows.filter((e) => ["REJECTED", "CANCELLED"].includes(text(e.status, ""))).length;
  const history = rows.filter((e) => ["APPROVED", "DOWNLOADED", "REJECTED", "EXPIRED"].includes(text(e.status, ""))).slice(0, 2);

  /* ---- actions ---- */
  const canDecide = can("approvals.approve") && recStatus === "PENDING_APPROVAL" && !act.busy;
  const cycleFilter = () => setFilter((f) => FILTER_CYCLE[(FILTER_CYCLE.indexOf(f) + 1) % FILTER_CYCLE.length]);
  const exportRegister = () => {
    if (!filtered.length) return notice.show("Nothing to export in this view.");
    downloadCsv(
      `export-requests-${new Date().toISOString().slice(0, 10)}`,
      ["Request", "Requested by", "Data scope", "Purpose", "Status", "Classification", "Expiry / download"],
      filtered.map((r) => [r.id, r.user, r.scope, r.purpose, r.status, r.classification, r.expiry]),
    );
  };
  /** The pending approval that decides this export */
  const approvalFor = async () => {
    const list = records((await authorizedRequest<CrmRecord[]>("/approvals?type=EXPORT_REQUEST&status=PENDING&limit=100")).data);
    return list.find((a) => text(a.entityId, "") === recId);
  };
  const decide = async (decision: "APPROVE" | "REJECT") => {
    if (!rec) return notice.show("Select an export request first.");
    if (recStatus !== "PENDING_APPROVAL") return notice.show("Only a request waiting for approval can be decided.");
    try {
      const approval = await approvalFor();
      if (!approval) return notice.show("The approval for this export was not found. Open Approvals (SA-004) to decide it.");
      const what = `${selected.id} · ${selected.scope} · ${selected.classification}\nPurpose: ${selected.purpose}`;
      if (decision === "APPROVE" && !window.confirm(`Approve this export?\n\n${what}\n\nThe requester can download it once, within 24 hours.`)) return;
      const reason = act.ask(decision === "APPROVE" ? "Approval note (at least 5 characters):" : "Why is the export denied? (at least 5 characters)", 5);
      if (!reason) return;
      await act.post(`/approvals/${text(approval.id, "")}/decision`, { decision, reason }, decision === "APPROVE" ? "Export approved." : "Export denied.");
    } catch (err) {
      notice.show(err instanceof Error ? err.message : "The decision could not be saved.");
    }
  };
  /** Preview masked fields: the columns and first rows, always masked */
  const previewMasked = async () => {
    if (!recId) return notice.show("Select an export request first.");
    try {
      const p = (await authorizedRequest<CrmRecord>(`/exports/${recId}/preview`)).data;
      if (!p) return;
      setPreview(p);
      const cols = (p.columns as string[]) ?? [];
      const sample = records(p.sample).map((r) => cols.map((c) => `${c}: ${text(r[c], "")}`).join("\n")).join("\n\n");
      openReadingWindow(`${text(p.requestNo)} · ${humanize(text(p.dataset, ""))} · masked preview`, [
        { heading: `${text(p.total)} row(s) · ${cols.length} column(s)`, body: `Columns: ${cols.join(", ") || "none"}\n\nPersonal data in the file: ${p.includePersonalData ? "requested (shown only if approved)" : "masked"}` },
        { heading: "First rows (masked)", body: sample || "No rows match this request." },
      ]);
    } catch (err) {
      notice.show(err instanceof Error ? err.message : "The preview could not be loaded.");
    }
  };
  /** View download audit: approved / downloaded / expired exports */
  const downloadAudit = () => {
    const lines = rows
      .filter((e) => ["APPROVED", "DOWNLOADED", "EXPIRED"].includes(text(e.status, "")))
      .map((e) => `${text(e.requestNo)} · ${humanize(text(e.dataset, ""))} · ${humanize(text(e.status, ""))}${e.downloadedAt ? ` · downloaded ${shortDateTime(text(e.downloadedAt, ""))} · ${text(e.rows)} rows` : e.expiresAt ? ` · link until ${shortDateTime(text(e.expiresAt, ""))}` : ""}\n  by ${names.get(text(e.requestedBy, "")) ?? "staff member"} · ${text(e.purpose)}`);
    const ok = openReadingWindow("Export download audit", [{ heading: `${lines.length} approved export(s)`, body: lines.join("\n\n") || "No approved exports yet." }]);
    if (!ok) notice.show("Allow pop-ups to see the audit.");
  };
  /** Revoke link: cancel an approved, not yet downloaded export */
  const revokeLink = async () => {
    const version = act.versionOf(rec);
    if (version === undefined) return;
    if (recStatus !== "APPROVED") return notice.show("Only an approved, not yet downloaded export link can be revoked.");
    if (!window.confirm(`Revoke the download link of ${selected.id}? The requester will not be able to download it.`)) return;
    await act.post(`/exports/${recId}/cancel`, { version }, "Download link revoked.");
  };

  return (
    <SuperAdminFrame active="system-security">
      <div className="space-y-2.5">
        <PageHead
          light
          title="Data Access & Export Control"
          links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ScreenSwitch current="SA-067" screens={securityScreens} />
          </div>
        </PageHead>

        <KpiRow cols={6}>
          <KpiTile tone="blue" value={count(liveExports.length)} label="Export requests" sub="Live register" icon={Radio} />
          <KpiTile tone="green" value={count(liveExports.filter((e) => e.status === "Approved").length)} label="Approved" sub="Live register" icon={Bell} />
          <KpiTile tone="orange" value={count(denied)} label="Denied / revoked" sub="Live register" icon={CircleCheck} />
          <KpiTile tone="purple" value={count(liveExports.filter((e) => e.status === "Review").length)} label="Review due" sub="Live register" icon={UsersRound} />
          <KpiTile tone="blue" value={count(records(exportsQuery.data).filter((e) => text(e.status) === "EXPIRED").length)} label="Expired links" sub="Live register" icon={Network} />
          <KpiTile tone="green" value={count(rows.filter((e) => e.includePersonalData === true).length)} label="Personal data asked" sub="Needs strict review" icon={Radio} />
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
            <Panel title="Data Access & Export Control · register">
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
                        <th className="px-2 py-1.5">Request ID</th>
                        <th className="px-2 py-1.5">User</th>
                        <th className="px-2 py-1.5">Data scope</th>
                        <th className="px-2 py-1.5">Purpose</th>
                        <th className="px-2 py-1.5">Approver</th>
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
                          <td className="px-2 py-1.5 text-slate-600">{row.scope}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.purpose}</td>
                          <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{row.approver}</td>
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
                  <PrimaryButton onClick={() => decide("APPROVE")} disabled={!canDecide}>Review request</PrimaryButton>
                  <button type="button" onClick={() => decide("REJECT")} disabled={!canDecide} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Deny export</button>
                  <button type="button" onClick={previewMasked} disabled={!recId || act.busy} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Preview masked fields</button>
                </div>
              </div>
            </Panel>

            <Panel title="Export approval & download history">
              <div className="space-y-2">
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
                <div className="divide-y divide-slate-100 text-[15px]">
                  {history.map((h) => (
                    <div key={text(h.id, "")} className="flex items-center justify-between py-1.5">
                      <span className="text-slate-600">{text(h.requestNo)}</span>
                      <span className="font-semibold text-slate-800">
                        {humanize(text(h.status, ""))}
                        {h.downloadedAt ? ` · downloaded ${shortDateTime(text(h.downloadedAt, ""))}` : text(h.status, "") === "APPROVED" ? " · download pending" : " · no download"}
                      </span>
                    </div>
                  ))}
                  {!history.length && (
                    <div className="flex items-center justify-between py-1.5">
                      <span className="text-slate-600">History</span>
                      <span className="font-semibold text-slate-800">No decided exports yet</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-600">Link protection</span>
                    <span className="font-semibold text-slate-800">Time-limited · no public links</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={downloadAudit}>View download audit</PrimaryButton>
                  <button type="button" onClick={revokeLink} disabled={recStatus !== "APPROVED" || act.busy} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Revoke link</button>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-2.5 lg:col-span-4">
            <Panel title={`Export preview · ${selected.id}`}>
              <div className="space-y-2">
                <div className="divide-y divide-slate-100 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Classification</span>
                    <span className="font-semibold text-slate-800">{selected.classification}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Purpose</span>
                    <span className="font-semibold text-slate-800">{selected.purpose}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Allowed fields</span>
                    <span className="font-semibold text-slate-800">{selected.allowedFields}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Excluded</span>
                    <span className="font-semibold text-slate-800">{selected.excluded}</span>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[15px]">
                  <p className="mb-1 font-semibold text-slate-800">Masked preview</p>
                  {selected.maskedLines.map((line, i) => (
                    <p key={`${i}-${line}`} className="text-slate-600">{line}</p>
                  ))}
                  {!selected.maskedLines.length && <p className="text-slate-500">Use “Preview masked fields” to see the first rows.</p>}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 text-[15px]">
                  <span className="text-slate-500">Download expiry</span>
                  <span className="font-semibold text-slate-800">{selected.expiry}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={() => decide("APPROVE")} disabled={!canDecide}>Review request</PrimaryButton>
                  <button type="button" onClick={() => decide("REJECT")} disabled={!canDecide} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Deny export</button>
                </div>
              </div>
            </Panel>

            <Panel title="Data loss prevention">
              <div className="divide-y divide-slate-100 text-[15px]">
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Review due</span>
                  <span className="font-semibold text-slate-800">{count(reviewDue)}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Denied / revoked</span>
                  <span className="font-semibold text-slate-800">{count(denied)}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Public links</span>
                  <span className="font-semibold text-slate-800">Not allowed</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Audit</span>
                  <span className="font-semibold text-slate-800">Actor / scope / reason</span>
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

