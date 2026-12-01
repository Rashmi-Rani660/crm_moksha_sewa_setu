"use client";

/** SA-068 — Consent & Privacy Management: the consent register, withdrawals and privacy requests. */

import { Fragment, useState } from "react";
import { authorizedRequest } from "@/lib/api/authorized";
import { qs, useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, choose, count, EMPTY, number, records, text, type CrmRecord } from "@/lib/crm/data";
import { downloadCsv, openReadingWindow, useRecordActions, nowMs } from "@/lib/crm/useRecordActions";
import { humanize, shortDate } from "@/lib/format";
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
type ConsentStatus = "Active" | "Withdrawn";
type ConsentFilter = "All" | ConsentStatus;

interface ConsentRecord {
  id: string;
  relatedRecord: string;
  purpose: string;
  grantedDate: string;
  retention: string;
  status: ConsentStatus;
  withdrawal: string;
  processing: string;
  owner: string;
  evidence: string;
  /** the API record */
  raw: CrmRecord;
}

const FILTER_CYCLE: ConsentFilter[] = ["All", "Active", "Withdrawn"];
const PURPOSES = [
  { name: "DATA_PROCESSING", label: "Data processing" },
  { name: "COMMUNICATION_WHATSAPP", label: "WhatsApp messages" },
  { name: "COMMUNICATION_SMS", label: "SMS messages" },
  { name: "COMMUNICATION_EMAIL", label: "E-mail messages" },
  { name: "PHOTO_STORY", label: "Photos / stories" },
  { name: "CALL_RECORDING", label: "Call recording" },
  { name: "GPS_TRACKING", label: "GPS tracking (on duty)" },
];
const SUBJECT_KINDS = [{ name: "FAMILY", label: "Family" }, { name: "DONOR", label: "Donor" }, { name: "VOLUNTEER", label: "Volunteer" }, { name: "STAFF", label: "Staff" }];
const CHANNELS = [
  { name: "PHONE", label: "Phone call" },
  { name: "WHATSAPP", label: "WhatsApp" },
  { name: "EMAIL", label: "E-mail" },
  { name: "IN_PERSON", label: "In person" },
  { name: "WEBSITE", label: "Website" },
  { name: "APP", label: "Mobile app" },
];
const PRIVACY_KINDS = [{ name: "ACCESS", label: "Access (a copy of their data)" }, { name: "CORRECTION", label: "Correction" }, { name: "ERASURE", label: "Erasure (delete their data)" }];

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "records", label: "Records" },
  { id: "review", label: "Review & approvals" },
  { id: "activity", label: "Activity history" },
  { id: "reports", label: "Reports" },
];

const PIPELINE_STEPS: { label: string; tone: "blue" | "green" }[] = [
  { label: "Receive", tone: "blue" },
  { label: "Verify", tone: "green" },
  { label: "Review", tone: "blue" },
  { label: "Act", tone: "green" },
  { label: "Confirm", tone: "blue" },
];

const STATUS_BADGE: Record<ConsentStatus, string> = {
  Active: "border border-emerald-200 bg-emerald-50 text-emerald-700",
  Withdrawn: "border border-amber-200 bg-amber-50 text-amber-700",
};

export default function SA068ConsentPrivacy() {
  const notice = useNotice();
  const act = useRecordActions(notice.show);
  const { can } = act;
  const consentsQuery = useCrmQuery<CrmRecord[]>(can("security.view") ? "/security/consents/register?limit=100" : null);
  const privacyQuery = useCrmQuery<CrmRecord[]>(can("security.view") ? "/security/privacy-requests?limit=100" : null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<ConsentFilter>("All");

  const liveConsents: ConsentRecord[] = records(consentsQuery.data).map((c) => {
    const granted = c.granted === true;
    const contact = text(at(c, "subject.mobileMasked") ?? at(c, "subject.emailMasked"), "");
    return {
      id: `CNS-${text(c.id, "").slice(-6).toUpperCase()}`,
      relatedRecord: [text(at(c, "subject.name"), ""), humanize(text(at(c, "subject.kind"), "")), contact].filter(Boolean).join(" · ") || EMPTY,
      purpose: humanize(text(c.purpose, "")),
      grantedDate: shortDate(text(c.at, "")),
      retention: humanize(text(c.channel, "")),
      status: granted ? "Active" : "Withdrawn",
      withdrawal: granted ? "None" : shortDate(text(c.at, "")),
      processing: granted ? "Allowed" : "Stopped for this purpose",
      owner: humanize(text(at(c, "subject.kind"), "")),
      evidence: text(c.evidence, "Recorded by staff"),
      raw: c,
    };
  });

  const q = search.trim().toLowerCase();
  const filtered = liveConsents.filter(
    (r) =>
      (filter === "All" || r.status === filter) &&
      (!q || r.id.toLowerCase().includes(q) || r.relatedRecord.toLowerCase().includes(q) || r.purpose.toLowerCase().includes(q)),
  );

  const selected: ConsentRecord =
    liveConsents.find((r) => r.id === selectedId) ?? filtered[0] ?? liveConsents[0] ?? { id: EMPTY, relatedRecord: EMPTY, purpose: EMPTY, grantedDate: EMPTY, retention: EMPTY, status: "Active", withdrawal: EMPTY, processing: EMPTY, owner: EMPTY, evidence: EMPTY, raw: {} };
  const privRows = records(privacyQuery.data);
  const privOpen = privRows.filter((p) => ["RECEIVED", "PENDING_APPROVAL"].includes(text(p.status, "")));
  const privOverdue = privOpen.filter((p) => new Date(text(p.dueAt, "")).getTime() < nowMs());

  /* ---- actions ---- */
  const canManage = can("security.manage") && !act.busy;
  const cycleFilter = () => setFilter((f) => FILTER_CYCLE[(FILTER_CYCLE.indexOf(f) + 1) % FILTER_CYCLE.length]);
  const exportRegister = () => {
    if (!filtered.length) return notice.show("Nothing to export in this view.");
    downloadCsv(
      `consents-${new Date().toISOString().slice(0, 10)}`,
      ["Consent", "Person (masked)", "Purpose", "Recorded on", "Channel", "Status", "Evidence"],
      filtered.map((r) => [r.id, r.relatedRecord, r.purpose, r.grantedDate, r.retention, r.status, r.evidence]),
    );
  };
  const contactOf = (label: string): { mobile?: string; email?: string } | undefined => {
    const v = act.ask(label, 5);
    if (!v) return undefined;
    const digits = v.replace(/\D/g, "").slice(-10);
    if (/@/.test(v)) return { email: v.toLowerCase() };
    if (/^[6-9]\d{9}$/.test(digits)) return { mobile: digits };
    notice.show("Enter a 10-digit mobile number or an e-mail address.");
    return undefined;
  };
  /** Review consent: one person's current consent per purpose and their full history */
  const reviewConsent = async () => {
    const who = contactOf("Mobile number or e-mail of the person:");
    if (!who) return;
    try {
      const r = (await authorizedRequest<CrmRecord>(`/security/consents${qs(who)}`)).data;
      const current = records(r?.current).map((c) => `${humanize(text(c.purpose, ""))}: ${c.granted === null ? "not recorded" : c.granted ? "GIVEN" : "WITHDRAWN"}${c.at ? ` (${shortDate(text(c.at, ""))}, ${humanize(text(c.channel, ""))})` : ""}`);
      const history = records(r?.history).map((h) => `${shortDate(text(h.at, ""))} · ${humanize(text(h.purpose, ""))} · ${h.granted ? "given" : "withdrawn"} · ${humanize(text(h.channel, ""))}${h.evidence ? `\n  ${text(h.evidence)}` : ""}`);
      const ok = openReadingWindow(`Consent of ${who.mobile ?? who.email}`, [
        { heading: "Current consent per purpose", body: current.join("\n") },
        { heading: `History (${history.length})`, body: history.join("\n\n") || "No consent has been recorded for this person." },
      ]);
      if (!ok) notice.show("Allow pop-ups to review consent.");
    } catch (err) {
      notice.show(err instanceof Error ? err.message : "Consent could not be loaded.");
    }
  };
  /** Process withdrawal: record that a person withdrew consent for one purpose */
  const processWithdrawal = async () => {
    const purpose = choose(PURPOSES, "Consent being withdrawn", "label");
    if (!purpose) return;
    const who = contactOf("Mobile number or e-mail of the person:");
    if (!who) return;
    const kind = choose(SUBJECT_KINDS, "The person is a", "label");
    if (!kind) return;
    const channel = choose(CHANNELS, "How did they tell us?", "label");
    if (!channel) return;
    const evidence = act.ask("Evidence / note (e.g. 'Asked on call, 26 Nov'):", 0) ?? undefined;
    await act.post(
      "/security/consents",
      { subject: { kind: text(kind.name), ...who }, purpose: text(purpose.name), granted: false, channel: text(channel.name), ...(evidence ? { evidence } : {}) },
      "Withdrawal recorded. Messages on that channel are stopped.",
    );
  };
  /** Open privacy request: access / correction / erasure, optionally sent straight for approval */
  const openPrivacyRequest = async () => {
    const kind = choose(PRIVACY_KINDS, "Type of request", "label");
    if (!kind) return;
    const name = act.ask("Name of the person:", 2);
    if (!name) return;
    const who = contactOf("The mobile number or e-mail they used with us:");
    if (!who) return;
    const details = act.ask("What exactly do they ask for?", 2);
    if (!details) return;
    const created = await act.post("/security/privacy-requests", { kind: text(kind.name), subject: { name, ...who }, details }, "Privacy request received.");
    const v = number(created?.version);
    if (v === undefined) return;
    if (window.confirm("Has the person's identity been verified (ID / call-back)? If yes, the request is sent to a Super Admin for approval now.")) {
      await act.post(`/security/privacy-requests/${text(created?.id, "")}/submit`, { version: v, verifiedIdentity: true }, "Sent for approval.");
    }
  };
  /** Request history: every privacy request with its status and deadline */
  const requestHistory = () => {
    const lines = privRows.map((p) => `${text(p.requestNo)} · ${humanize(text(p.kind, ""))} · ${humanize(text(p.status, ""))} · due ${shortDate(text(p.dueAt, ""))}\n  ${text(at(p, "subject.name"))} — ${text(p.details)}`);
    const ok = openReadingWindow("Privacy request history", [{ heading: `${privRows.length} request(s)`, body: lines.join("\n\n") || "No privacy requests yet." }]);
    if (!ok) notice.show("Allow pop-ups to see the history.");
  };
  /** Retention review: open erasure requests and withdrawn consents that limit what may be kept */
  const retentionReview = () => {
    const erasure = privRows.filter((p) => text(p.kind, "") === "ERASURE");
    const withdrawn = liveConsents.filter((c) => c.status === "Withdrawn");
    const ok = openReadingWindow("Retention review", [
      {
        heading: `Erasure requests (${erasure.length})`,
        body: erasure.map((p) => `${text(p.requestNo)} · ${humanize(text(p.status, ""))} · due ${shortDate(text(p.dueAt, ""))}`).join("\n") || "None.",
      },
      {
        heading: `Withdrawn consents (${withdrawn.length})`,
        body: withdrawn.map((c) => `${c.id} · ${c.purpose} · ${c.relatedRecord} · since ${c.withdrawal}`).join("\n") || "None.",
      },
    ]);
    if (!ok) notice.show("Allow pop-ups to see the review.");
  };

  return (
    <SuperAdminFrame active="system-security">
      <div className="space-y-2.5">
        <PageHead
          light
          title="Consent & Privacy Management"
          links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
        >
          <div className="flex flex-wrap items-center gap-2">
            <ScreenSwitch current="SA-068" screens={securityScreens} />
          </div>
        </PageHead>

        <KpiRow cols={6}>
          <KpiTile tone="blue" value={count(liveConsents.length)} label="Consent records" sub="Live register" icon={Radio} />
          <KpiTile tone="green" value={count(liveConsents.filter((c) => c.status === "Withdrawn").length)} label="Withdrawn" sub="Live register" icon={Bell} />
          <KpiTile tone="orange" value={count(privOverdue.length)} label="Requests overdue" sub="Past the due date" icon={CircleCheck} />
          <KpiTile tone="purple" value={count(privOpen.length)} label="Open requests" sub="Received / in approval" icon={UsersRound} />
          <KpiTile tone="blue" value={count(privRows.length)} label="Privacy requests" sub="Live register" icon={Network} />
          <KpiTile tone="green" value={count(privRows.filter((p) => text(p.status) === "PENDING_APPROVAL").length)} label="Approval pending" sub="Super Admin decision" icon={Radio} />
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
            <Panel title="Consent & Privacy Management · register">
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
                        <th className="px-2 py-1.5">Consent ID</th>
                        <th className="px-2 py-1.5">Person (masked)</th>
                        <th className="px-2 py-1.5">Purpose</th>
                        <th className="px-2 py-1.5">Recorded on</th>
                        <th className="px-2 py-1.5">Channel</th>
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
                          <td className="px-2 py-1.5 font-medium text-slate-700">{row.relatedRecord}</td>
                          <td className="px-2 py-1.5 text-slate-600">{row.purpose}</td>
                          <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">{row.grantedDate}</td>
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
                  <PrimaryButton onClick={reviewConsent}>Review consent</PrimaryButton>
                  <button type="button" onClick={processWithdrawal} disabled={!canManage} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Process withdrawal</button>
                  <button type="button" onClick={openPrivacyRequest} disabled={!canManage} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Open privacy request</button>
                </div>
              </div>
            </Panel>

            <Panel title="Privacy request queue">
              <div className="space-y-2">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[15px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-slate-50/80 text-[14px] font-semibold text-slate-600">
                        <th className="px-2 py-1.5">Request</th>
                        <th className="px-2 py-1.5">Type</th>
                        <th className="px-2 py-1.5">Deadline</th>
                        <th className="px-2 py-1.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {privOpen.slice(0, 4).map((p) => (
                        <tr key={text(p.id, "")}>
                          <td className="px-2 py-1.5 font-semibold text-slate-800">{text(p.requestNo)}</td>
                          <td className="px-2 py-1.5 text-slate-600">{humanize(text(p.kind, ""))}</td>
                          <td className="px-2 py-1.5 text-slate-600">{shortDate(text(p.dueAt, ""))}</td>
                          <td className="px-2 py-1.5 text-right text-slate-600">{humanize(text(p.status, ""))}</td>
                        </tr>
                      ))}
                      {!privOpen.length && (
                        <tr>
                          <td colSpan={4} className="px-2 py-3 text-center text-slate-500">No open privacy requests.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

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

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={requestHistory}>Request history</PrimaryButton>
                  <button type="button" onClick={retentionReview} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50">Retention review</button>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-2 lg:col-span-4">
            <Panel title={`Selected consent · ${selected.id}`}>
              <div className="space-y-1.5">
                <div className="divide-y divide-slate-100 text-[14px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Purpose</span>
                    <span className="font-semibold text-slate-800">{selected.purpose}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Withdrawal</span>
                    <span className="font-semibold text-slate-800">{selected.withdrawal}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Processing</span>
                    <span className="font-semibold text-slate-800">{selected.processing}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Retention</span>
                    <span className="font-semibold text-slate-800">Legal / policy review</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Person type</span>
                    <span className="font-semibold text-slate-800">{selected.owner}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Evidence</span>
                    <span className="font-semibold text-slate-800">{selected.evidence}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <PrimaryButton onClick={reviewConsent}>Review consent</PrimaryButton>
                  <button type="button" onClick={processWithdrawal} disabled={!canManage} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Process withdrawal</button>
                </div>
                <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1 text-[15px]">
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Notice version</span>
                    <span className="font-semibold text-slate-800">Versioned · review evidence</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Retention deadline</span>
                    <span className="font-semibold text-slate-800">Pending policy decision</span>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Privacy safeguards">
              <div className="divide-y divide-slate-100 text-[15px]">
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Off-duty GPS</span>
                  <span className="font-semibold text-slate-800">Disabled</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Consent notice</span>
                  <span className="font-semibold text-slate-800">Versioned</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Data minimisation</span>
                  <span className="font-semibold text-slate-800">Required</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Deletion requests</span>
                  <span className="font-semibold text-slate-800">Reviewed by authority</span>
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

