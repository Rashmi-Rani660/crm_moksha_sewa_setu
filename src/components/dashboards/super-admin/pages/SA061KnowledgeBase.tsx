"use client";

/** SA-061 — Knowledge Base & SOP Management: the live article register, revisions and publishing. */

import { Fragment, useState } from "react";
import { authorizedRequest } from "@/lib/api/authorized";
import { qs, useCrmQuery } from "@/lib/api/useCrmQuery";
import { choose, count, EMPTY, number, records, text, type CrmRecord } from "@/lib/crm/data";
import { downloadCsv, openReadingWindow, pickTextFile, useRecordActions } from "@/lib/crm/useRecordActions";
import { humanize, shortDate, shortDateTime } from "@/lib/format";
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

type TabId =
  | "overview"
  | "records"
  | "review"
  | "activity"
  | "reports";

type SopStatus = "Approved" | "Review due" | "In review" | "Draft" | "Retired";
type KbFilter = "All" | SopStatus;

interface SopRecord {
  id: string;
  title: string;
  category: string;
  version: string;
  owner: string;
  status: SopStatus;
  aiIndexStatus: string;
  nextReview: string;
  previewSteps: string[];
  /** the API record the actions work on */
  raw: CrmRecord;
}

const FILTER_CYCLE: KbFilter[] = ["All", "Approved", "In review", "Review due", "Draft", "Retired"];
const KINDS = [{ name: "SOP" }, { name: "GUIDE" }, { name: "FAQ" }, { name: "POLICY" }];
const AUDIENCES = [{ name: "USER", label: "All staff" }, { name: "ADMIN", label: "Admins and above" }, { name: "SUPER_ADMIN", label: "Super admins only" }];

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "records", label: "Records" },
  { id: "review", label: "Review & approvals" },
  { id: "activity", label: "Activity history" },
  { id: "reports", label: "Reports" },
];

const PIPELINE_STEPS: { label: string; tone: "blue" | "green" }[] = [
  { label: "Draft", tone: "blue" },
  { label: "Review", tone: "green" },
  { label: "Approve", tone: "blue" },
  { label: "Publish", tone: "green" },
  { label: "Index", tone: "blue" },
];

const STATUS_BADGE_CLASS: Record<SopStatus, string> = {
  Approved: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  "Review due": "bg-amber-50 text-amber-700 border border-amber-200",
  Draft: "bg-amber-50 text-amber-700 border border-amber-200",
  Retired: "bg-sky-50 text-sky-700 border border-sky-200",
  "In review": "bg-sky-50 text-sky-700 border border-sky-200",
};

export default function SA061KnowledgeBase() {
  const notice = useNotice();
  const act = useRecordActions(notice.show);
  const { can } = act;
  const kb = useCrmQuery<CrmRecord[]>(can("knowledge_base.view") ? "/knowledge-base?limit=100" : null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [filter, setFilter] = useState<KbFilter>("All");

  const liveRecords: SopRecord[] = records(kb.data).map((a) => {
    const status = text(a.status, "");
    const mappedStatus: SopStatus =
      status === "ARCHIVED" ? "Retired" : status === "IN_REVIEW" ? "In review" : status === "DRAFT" ? "Draft" : a.reviewOverdue === true ? "Review due" : "Approved";
    const live = number(a.publishedRevision);
    return {
      id: text(a.slug ?? a.id),
      title: text(a.title),
      category: `${humanize(text(a.kind, ""))} · ${humanize(text(a.category, ""))}`,
      version: `v${text(a.revision ?? 1)}${live !== undefined && live !== number(a.revision) ? ` (live v${live})` : ""}`,
      owner: AUDIENCES.find((x) => x.name === text(a.audience, ""))?.label ?? humanize(text(a.audience, "")),
      status: mappedStatus,
      aiIndexStatus: live !== undefined ? `Used by AI (v${live})` : "Not used by AI (unpublished)",
      nextReview: a.reviewDueAt ? shortDate(text(a.reviewDueAt, "")) : EMPTY,
      previewSteps: text(a.summary, "") ? [text(a.summary, "")] : [],
      raw: a,
    };
  });

  const q = search.trim().toLowerCase();
  const filteredRecords = liveRecords.filter(
    (r) =>
      (filter === "All" || r.status === filter) &&
      (!q ||
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.owner.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)),
  );

  const selectedRow = liveRecords.find((r) => r.id === selectedId) ?? filteredRecords[0] ?? liveRecords[0];
  const recId = text(selectedRow?.raw.id, "");
  const detail = useCrmQuery<CrmRecord>(recId ? `/knowledge-base/${recId}` : null);
  const full = detail.data && text(detail.data.id, "") === recId ? detail.data : undefined;
  const bodyLines = text(full?.body, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const selectedSop: SopRecord = selectedRow
    ? { ...selectedRow, previewSteps: bodyLines.length ? bodyLines.slice(0, 4) : selectedRow.previewSteps }
    : { id: EMPTY, title: EMPTY, category: EMPTY, version: EMPTY, owner: EMPTY, status: "Draft", aiIndexStatus: EMPTY, nextReview: EMPTY, previewSteps: [], raw: {} };
  const status = text(selectedRow?.raw.status, "");
  const history = records(full?.history);
  const versionChoices = history.map((h) => ({ ...h, name: `v${text(h.revision)} · ${text(h.title)} · ${shortDateTime(text(h.at, ""))}` }));

  /* ---- live side figures ---- */
  const reviewDue = liveRecords.filter((r) => r.status === "Review due" || r.status === "In review").length;
  const newRevisionPending = liveRecords.filter(
    (r) => number(r.raw.publishedRevision) !== undefined && number(r.raw.publishedRevision) !== number(r.raw.revision),
  ).length;

  /* ---- actions ---- */
  const canCreate = can("knowledge_base.create") && !act.busy;
  const canEdit = can("knowledge_base.edit") && !!recId && !act.busy;
  const failed = (err: unknown, fallback: string) => notice.show(err instanceof Error ? err.message : fallback);

  const cycleFilter = () => setFilter((f) => FILTER_CYCLE[(FILTER_CYCLE.indexOf(f) + 1) % FILTER_CYCLE.length]);
  const exportRegister = () => {
    if (!filteredRecords.length) return notice.show("Nothing to export in this view.");
    downloadCsv(
      `knowledge-base-${new Date().toISOString().slice(0, 10)}`,
      ["Document", "Title", "Kind · category", "Version", "Audience", "Status", "AI use", "Next review"],
      filteredRecords.map((r) => [r.id, r.title, r.category, r.version, r.owner, r.status, r.aiIndexStatus, r.nextReview]),
    );
  };
  const readFile = async () => {
    try {
      return await pickTextFile();
    } catch (err) {
      failed(err, "The file could not be read.");
      return undefined;
    }
  };

  /** Upload document: a new article drafted from a .txt / .md file */
  const uploadDocument = async () => {
    const file = await readFile();
    if (!file) return;
    if (file.text.trim().length < 2) return notice.show("The file is empty.");
    const title = act.ask("Title of the document:", 2, file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    if (!title) return;
    const kind = choose(KINDS, "Kind of document");
    if (!kind) return;
    const category = act.ask("Category code (e.g. OPERATIONS, CREMATION, FINANCE):", 2, "OPERATIONS")?.toUpperCase().replace(/[^A-Z0-9_]+/g, "_");
    if (!category) return;
    const audience = choose(AUDIENCES, "Who can read it", "label");
    if (!audience) return;
    const created = await act.post(
      "/knowledge-base",
      { title, kind: text(kind.name), category, audience: text(audience.name), body: file.text.slice(0, 50_000) },
      "Document uploaded as a draft.",
    );
    if (created?.slug) setSelectedId(text(created.slug));
  };

  /** Upload (selected): the file becomes the next revision of the selected article */
  const uploadRevision = async () => {
    const version = act.versionOf(selectedRow?.raw);
    if (version === undefined) return;
    if (status === "IN_REVIEW") return notice.show("The article is in review. Take it back from review before uploading a new revision.");
    if (status === "ARCHIVED") return notice.show("Restore the article before uploading a new revision.");
    const file = await readFile();
    if (!file) return;
    await act.post(`/knowledge-base/${recId}`, { version, body: file.text.slice(0, 50_000) }, "New revision saved as a draft.", "PATCH");
  };

  /** Review version: send the draft revision for Super Admin approval (or take it back) */
  const reviewVersion = async () => {
    const version = act.versionOf(selectedRow?.raw);
    if (version === undefined) return;
    if (status === "DRAFT") {
      await act.post(`/knowledge-base/${recId}/submit`, { version }, "Sent for review.");
      return;
    }
    if (status === "IN_REVIEW") {
      if (window.confirm(`"${selectedSop.title}" is waiting for approval. Take it back from review?`)) {
        await act.post(`/knowledge-base/${recId}/withdraw`, { version }, "Taken back from review.");
      }
      return;
    }
    notice.show(status === "PUBLISHED" ? "This version is already published. Upload a new revision to change it." : "Restore the article first.");
  };

  const openDocument = () => {
    if (!full) return notice.show("Select a document and wait for it to load.");
    const ok = openReadingWindow(`${text(full.title)} · v${text(full.revision)}`, [
      { heading: `${humanize(text(full.status, ""))} text`, body: text(full.body, "") },
    ]);
    if (!ok) notice.show("Allow pop-ups to open the document.");
  };

  const revisionText = async (revision: number) => (await authorizedRequest<CrmRecord>(`/knowledge-base/${recId}/revisions/${revision}`)).data;

  const compareVersions = async () => {
    if (!full) return notice.show("Select a document and wait for it to load.");
    if (!history.length) return notice.show("This document has only one version.");
    const older = choose(versionChoices, "Compare the current text with");
    if (!older) return;
    try {
      const old = await revisionText(Number(older.revision));
      const ok = openReadingWindow(`${text(full.title)} · compare versions`, [
        { heading: `v${text(old?.revision)} (published ${shortDate(text(old?.at, ""))})`, body: text(old?.body, "") },
        { heading: `v${text(full.revision)} (${humanize(text(full.status, ""))})`, body: text(full.body, "") },
      ]);
      if (!ok) notice.show("Allow pop-ups to compare versions.");
    } catch (err) {
      failed(err, "The version could not be loaded.");
    }
  };

  /** Rollback: an earlier version's text becomes a new draft revision, sent for approval */
  const rollback = async () => {
    const version = act.versionOf(selectedRow?.raw);
    if (version === undefined || !full) return;
    if (!history.length) return notice.show("There is no earlier version to roll back to.");
    if (status === "IN_REVIEW") return notice.show("Take the article back from review before rolling back.");
    if (status === "ARCHIVED") return notice.show("Restore the article before rolling back.");
    const target = choose(versionChoices, "Roll back to");
    if (!target) return;
    if (!window.confirm(`Restore the text of v${text(target.revision)} as a new draft and send it for approval? Readers keep the current published text until it is approved.`)) return;
    try {
      const old = await revisionText(Number(target.revision));
      const saved = await act.post(`/knowledge-base/${recId}`, { version, title: text(old?.title, ""), body: text(old?.body, "") }, "Earlier version restored as a draft.", "PATCH");
      const v = number(saved?.version);
      if (v !== undefined) await act.post(`/knowledge-base/${recId}/submit`, { version: v }, "Rollback sent for approval.");
    } catch (err) {
      failed(err, "The version could not be loaded.");
    }
  };

  const reviewQueue = () => {
    setFilter("In review");
    setActiveTab("review");
  };

  /** Test retrieval: which published SOPs the AI assistant would rely on for a question */
  const testRetrieval = async () => {
    const question = act.ask("Ask a question the way a family or staff member would:", 4);
    if (!question) return;
    try {
      const r = (await authorizedRequest<CrmRecord>(`/knowledge-base/retrieval-test${qs({ q: question })}`)).data;
      const matches = records(r?.matches);
      const body = matches.length
        ? matches.map((m, i) => `${i + 1}. ${text(m.title)} (${text(m.kind)} · v${text(m.revision)} · score ${text(m.score)})\n   ${text(m.snippet, "")}`).join("\n\n")
        : "No published document matches this question. The assistant would tell staff to answer from their own knowledge or escalate.";
      const ok = openReadingWindow("Retrieval test", [{ heading: `“${question}”`, body }]);
      if (!ok) notice.show(matches.length ? `${matches.length} document(s) would be used: ${matches.map((m) => text(m.title)).join(", ")}` : "No published document matches.");
    } catch (err) {
      failed(err, "The test could not run.");
    }
  };

  return (
    <SuperAdminFrame active="knowledge-base">
      <div className="space-y-2.5">
      <PageHead
          light
        title="Knowledge Base & SOP Management"
        links={["Super Admin", "FY 2026–27", "Ghaziabad"]}
      >
        <div className="flex flex-wrap items-center gap-2">
          <ScreenSwitch current="SA-061" screens={knowledgeScreens} />
        </div>
      </PageHead>

      {/* 6 KPI Tiles */}
      <KpiRow cols={6}>
        <KpiTile
          tone="blue"
          value={count(liveRecords.filter((r) => r.status === "Approved").length)}
          label="Approved SOPs"
          sub="Live KB"
          icon={Radio}
        />
        <KpiTile
          tone="green"
          value={count(liveRecords.filter((r) => r.status === "Draft").length)}
          label="Drafts"
          sub="Live KB"
          icon={Bell}
        />
        <KpiTile
          tone="orange"
          value={count(liveRecords.filter((r) => r.status === "Review due").length)}
          label="Review due"
          sub="Live KB"
          icon={CircleCheck}
        />
        <KpiTile
          tone="purple"
          value={count(liveRecords.filter((r) => r.status === "Retired").length)}
          label="Retired"
          sub="Live KB"
          icon={UsersRound}
        />
        <KpiTile
          tone="blue"
          value={count(liveRecords.filter((r) => r.status === "Approved").length)}
          label="AI indexed"
          sub="Approved only"
          icon={Network}
        />
        <KpiTile
          tone="green"
          value={count(liveRecords.filter((r) => r.status === "Review due").length)}
          label="Sync pending"
          sub="Live KB"
          icon={Radio}
        />
      </KpiRow>

      {/* 5-Tab Bar */}
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs sm:grid-cols-5">
        {TABS.map((tab, idx) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 text-center text-[14px] font-semibold transition-colors ${
                idx > 0 ? "border-l border-slate-200" : ""
              } ${
                isActive
                  ? "bg-blue-700 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-2.5 lg:col-span-8">
          <Panel title="Knowledge Base & SOP Management · register">
            <div className="space-y-2">
              {/* Search + Filter + Export */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search records..."
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={cycleFilter}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  Filter: {filter}
                </button>
                <button
                  type="button"
                  onClick={exportRegister}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  Export
                </button>
              </div>

              {/* Register Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[15px]">
                  <thead>
                    <tr className="border-y border-slate-200 bg-slate-50/80 text-[14px] font-semibold text-slate-600">
                      <th className="px-2 py-1.5">Document ID</th>
                      <th className="px-2 py-1.5">Title</th>
                      <th className="px-2 py-1.5">Category</th>
                      <th className="px-2 py-1.5">Version</th>
                      <th className="px-2 py-1.5">Audience</th>
                      <th className="px-2 py-1.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.map((row) => {
                      const isSelected = row.id === selectedSop.id;
                      return (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedId(row.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-blue-50/60"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="py-1.5 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                            {row.id}
                          </td>
                          <td className="py-1.5 pr-3 font-medium text-slate-700">
                            {row.title}
                          </td>
                          <td className="py-1.5 pr-3 text-slate-600">
                            {row.category}
                          </td>
                          <td className="py-1.5 pr-3 text-slate-600">
                            {row.version}
                          </td>
                          <td className="py-1.5 pr-3 text-slate-600 whitespace-nowrap">
                            {row.owner}
                          </td>
                          <td className="py-1.5 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[15px] font-semibold ${
                                STATUS_BADGE_CLASS[row.status]
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredRecords.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-6 text-center text-[14px] text-slate-500"
                        >
                          No matching SOP records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Register Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <PrimaryButton onClick={uploadDocument} disabled={!canCreate}>Upload document</PrimaryButton>
                <button
                  type="button"
                  onClick={reviewVersion}
                  disabled={!canEdit}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Review version
                </button>
                <button
                  type="button"
                  onClick={() => openDocument()}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  Preview SOP
                </button>
              </div>
            </div>
          </Panel>

          {/* Publication & AI indexing */}
          <Panel title="Publication & AI indexing">
            <div className="space-y-2">
              {/* 5-step pipeline */}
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

              {/* Summary rows */}
              <div className="divide-y divide-slate-100 text-[15px]">
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">Review due</span>
                  <span className="font-semibold text-slate-800">
                    {count(reviewDue)} documents
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">New revision pending</span>
                  <span className="font-semibold text-slate-800">
                    {count(newRevisionPending)} published documents
                  </span>
                </div>
              </div>

              {/* Pipeline Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <PrimaryButton onClick={reviewQueue}>Review queue</PrimaryButton>
                <button
                  type="button"
                  onClick={testRetrieval}
                  disabled={!can("knowledge_base.edit") || act.busy}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Test retrieval
                </button>
                <button
                  type="button"
                  onClick={rollback}
                  disabled={!canEdit}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Rollback
                </button>
              </div>
            </div>
          </Panel>
        </div>

        {/* Right Column */}
        <div className="space-y-2.5 lg:col-span-4">
          <Panel title={`Selected SOP · ${selectedSop.title}`}>
            <div className="space-y-3">
              <div className="divide-y divide-slate-100 text-[15px]">
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">Version / audience</span>
                  <span className="font-semibold text-slate-800">
                    {selectedSop.version} · {selectedSop.owner}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">AI use</span>
                  <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[15px] font-semibold text-emerald-700">
                    {selectedSop.aiIndexStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">Next review</span>
                  <span className="font-semibold text-slate-800">
                    {selectedSop.nextReview}
                  </span>
                </div>
              </div>

              {/* Document preview box */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[15px]">
                <p className="mb-1.5 font-semibold text-slate-800">
                  Document preview · {selectedSop.id}
                </p>
                <div className="space-y-1 text-slate-600">
                  {selectedSop.previewSteps.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              </div>

              {/* Selected SOP Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <PrimaryButton onClick={() => openDocument()}>Open document</PrimaryButton>
                <button
                  type="button"
                  onClick={compareVersions}
                  disabled={!canEdit}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Compare versions
                </button>
                <button
                  type="button"
                  onClick={uploadRevision}
                  disabled={!canEdit}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[14px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Upload
                </button>
              </div>
            </div>
          </Panel>

          {/* Knowledge safeguards */}
          <Panel title="Knowledge safeguards">
            <div className="divide-y divide-slate-100 text-[15px]">
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">
                  Unapproved / expired SOP
                </span>
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[15px] font-semibold text-emerald-700">
                  Excluded from AI
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Source references</span>
                <span className="font-semibold text-slate-800">
                  Versioned record
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Upload safety</span>
                <span className="font-semibold text-slate-800">
                  Scan before indexing
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Access scope</span>
                <span className="font-semibold text-slate-800">
                  Department / role
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Change history</span>
                <span className="font-semibold text-slate-800">
                  Immutable audit
                </span>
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
