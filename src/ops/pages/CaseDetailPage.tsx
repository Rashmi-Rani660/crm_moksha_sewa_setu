"use client";
import { opsHref } from "@/ops/opsRoutes";

import { useEffect, useState, useCallback, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardList,
  FileCheck2,
  HandHeart,
  Loader2,
  Navigation,
  Receipt,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import typography from "@/ops/PagesTypography.module.css";
import { directionsUrl } from "@/ops/lib/maps";
import { Pill, SidebarCard, TagBadge } from "@/ops/components/ui/ListKit";
import { casesApi, NearestVolunteer } from "@/ops/lib/casesApi";
import { volunteersApi } from "@/ops/lib/volunteersApi";
import { expenseCategoriesApi } from "@/ops/lib/expenseCategoriesApi";
import CaseTeamChat from "@/ops/components/teamMessages/CaseTeamChat";
import CaseManagerCard from "@/ops/components/CaseManagerCard";
import {
  CaseDetail,
  CaseStatus,
  VerificationStatus,
  DocumentType,
  PaymentMode,
  AssignmentRole,
  ExpenseCategory,
} from "@/ops/lib/types";
import {
  CASE_STATUS_META,
  CASE_PRIORITY_META,
  CASE_STATUS_TRANSITIONS,
  EXPENSE_STATUS_META,
  ASSIGNMENT_STATUS_META,
  formatDateTime,
  formatCurrency,
} from "@/ops/lib/statusMeta";
import { ApiRequestError } from "@/ops/lib/api";

const DOC_TYPES: DocumentType[] = [
  "DEATH_CERTIFICATE",
  "ID_PROOF",
  "ADDRESS_PROOF",
  "CREMATION_PROOF",
  "CONSENT_FORM",
  "BILL",
  "OTHER",
];
const PAYMENT_MODES: PaymentMode[] = ["CASH", "UPI", "CARD", "NETBANKING", "WALLET", "CHEQUE", "BANK_TRANSFER"];
const BLOCKED_FOR_ASSIGNMENT: CaseStatus[] = ["NEW", "UNDER_VERIFICATION", "REJECTED", "CANCELLED"];

export default function CaseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [kase, setKase] = useState<CaseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const isBusy = busyAction !== null;

  const load = useCallback(async () => {
    const data = await casesApi.getById(params.id);
    setKase(data);
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    load().catch(() => setLoading(false));
  }, [load]);

  // -------- Volunteer assignment --------
  // Nearest-first (see moksha-backend's geocoding.ts) rather than a flat active-volunteers list —
  // a volunteer with no coordinates yet (geocoding still pending/failed) still shows up, just
  // sorted after every distance-ranked one, so nobody silently disappears from the picker.
  const [activeVolunteers, setActiveVolunteers] = useState<NearestVolunteer[]>([]);
  const [pickedVolunteerId, setPickedVolunteerId] = useState("");
  const [assignRole, setAssignRole] = useState<AssignmentRole>("PRIMARY");

  useEffect(() => {
    casesApi.nearestVolunteers(params.id).then(setActiveVolunteers).catch(() => setActiveVolunteers([]));
  }, [params.id]);

  const handleAssignVolunteer = async () => {
    if (!kase || !pickedVolunteerId) return;
    setBusyAction("assignVolunteer");
    setActionError("");
    try {
      await volunteersApi.assignToCase(kase._id, pickedVolunteerId, assignRole);
      setPickedVolunteerId("");
      await load();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Could not assign volunteer.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleWithdrawAssignment = async (assignmentId: string) => {
    if (!kase) return;
    const reason = window.prompt("Reason for withdrawing this volunteer (optional)?") ?? undefined;
    setBusyAction(`withdraw:${assignmentId}`);
    setActionError("");
    try {
      await casesApi.withdrawAssignment(kase._id, assignmentId, reason || undefined);
      await load();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Could not withdraw the assignment.");
    } finally {
      setBusyAction(null);
    }
  };

  // -------- Verify form --------
  const [verifyOutcome, setVerifyOutcome] = useState<VerificationStatus>("VERIFIED");
  const [verifyMethod, setVerifyMethod] = useState("CALL");
  const [verifyNote, setVerifyNote] = useState("");

  const handleVerify = async () => {
    if (!kase) return;
    setBusyAction("verify");
    setActionError("");
    try {
      await casesApi.verify(kase._id, { outcome: verifyOutcome, method: verifyMethod, note: verifyNote });
      setVerifyNote("");
      await load();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Could not record verification.");
    } finally {
      setBusyAction(null);
    }
  };

  // -------- Status transition --------
  const [nextStatus, setNextStatus] = useState<CaseStatus | "">("");

  const CANCELLABLE_STATUSES: CaseStatus[] = ["NEW", "UNDER_VERIFICATION", "APPROVED", "VOLUNTEER_ASSIGNED", "TRANSPORT_ARRANGED"];

  const handleCancelCase = async () => {
    if (!kase) return;
    const reason = window.prompt("Reason for cancelling this case?");
    if (!reason || reason.trim().length < 3) return;
    setBusyAction("cancel");
    setActionError("");
    try {
      await casesApi.cancel(kase._id, reason.trim());
      await load();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Could not cancel the case.");
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrintSummary = async () => {
    if (!kase) return;
    try {
      const html = await casesApi.summaryHtml(kase._id);
      const win = window.open("", "_blank");
      if (win) {
        win.document.write(html);
        win.document.close();
      }
    } catch {
      /* summary unavailable */
    }
  };

  const handleTransition = async () => {
    if (!kase || !nextStatus) return;
    setBusyAction("transition");
    setActionError("");
    try {
      await casesApi.transitionStatus(kase._id, nextStatus as CaseStatus);
      setNextStatus("");
      await load();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Could not update case status.");
    } finally {
      setBusyAction(null);
    }
  };

  // -------- Document upload --------
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docType, setDocType] = useState<DocumentType>("DEATH_CERTIFICATE");
  const [isProof, setIsProof] = useState(false);

  const handleUploadDocument = async () => {
    if (!kase || !docFile) return;
    setBusyAction("uploadDocument");
    setActionError("");
    try {
      await casesApi.addDocument(kase._id, docFile, docType, isProof);
      setDocFile(null);
      setIsProof(false);
      await load();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Could not upload document.");
    } finally {
      setBusyAction(null);
    }
  };

  // -------- Expense --------
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [expCategoryId, setExpCategoryId] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expMode, setExpMode] = useState<PaymentMode>("CASH");
  const [expPayee, setExpPayee] = useState("");

  useEffect(() => {
    expenseCategoriesApi.list().then(setExpenseCategories).catch(() => setExpenseCategories([]));
  }, []);

  const handleAddExpense = async () => {
    if (!kase || !expCategoryId || !expAmount) return;
    setBusyAction("addExpense");
    setActionError("");
    try {
      await casesApi.addExpense(kase._id, {
        categoryId: expCategoryId,
        amount: Number(expAmount),
        expenseDate: new Date(expDate).toISOString(),
        paymentMode: expMode,
        payeeName: expPayee || undefined,
      });
      setExpCategoryId("");
      setExpAmount("");
      setExpPayee("");
      await load();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Could not submit expense.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDecideExpense = async (expenseId: string, decision: "APPROVED" | "REJECTED") => {
    if (!kase) return;
    setBusyAction(`decide:${expenseId}:${decision}`);
    setActionError("");
    try {
      await casesApi.decideExpense(kase._id, expenseId, decision);
      await load();
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : "Could not record the decision.");
    } finally {
      setBusyAction(null);
    }
  };

  if (loading || !kase) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-text-muted">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  // Once verification is underway, steer admins to the Verify panel (which records the outcome
  // AND transitions) instead of the plain dropdown jumping straight to APPROVED/REJECTED.
  const rawNextStates = CASE_STATUS_TRANSITIONS[kase.status] ?? [];
  const transitionOptions =
    kase.status === "UNDER_VERIFICATION" ? [] : rawNextStates;

  const canAssignVolunteer = !BLOCKED_FOR_ASSIGNMENT.includes(kase.status);

  const request = kase.request;

  const statusMeta = CASE_STATUS_META[kase.status];
  const priorityMeta = CASE_PRIORITY_META[kase.priority];
  const priorityStyle = PRIORITY_STYLE[kase.priority] ?? PRIORITY_STYLE.NORMAL;
  const caseClosedOut = ["CANCELLED", "REJECTED", "CLOSED"].includes(kase.status);

  return (
    <div className={`${typography.pages} w-full min-w-0 bg-[#fffefb] px-[18px] pb-[15px] pt-[14px] text-[#182238]`}>
      <button
        type="button"
        onClick={() => router.push(opsHref("/cases"))}
        className="mb-[8px] inline-flex items-center gap-[5px] text-[9px] font-semibold text-[#475A83] transition hover:text-[#182238]"
      >
        <ArrowLeft size={12} />
        Back to Cases
      </button>

      {/* HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-[14px]">
        <div>
          <div className="flex flex-wrap items-center gap-[10px]">
            <h1 className="text-[20px] font-semibold leading-[25px] tracking-[-0.35px] text-[#293681]">{kase.caseId}</h1>
            <TagBadge style={priorityStyle}>{priorityMeta.label}</TagBadge>
            <Pill tone={statusMeta.tone}>{statusMeta.label}</Pill>
          </div>
          <p className="mt-[2px] text-[10px] font-semibold leading-[16px] text-slate-500">
            Opened {formatDateTime(kase.createdAt)}
            {request?.requestNo ? ` · ${request.requestNo}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[8px] sm:gap-[12px] lg:shrink-0 pt-[2px]">
          <button
            type="button"
            onClick={handlePrintSummary}
            className="flex h-[36px] items-center gap-[8px] rounded-[5px] border border-[#E0E5EB] bg-white px-[15px] text-[10px] font-semibold text-[#172762] transition hover:bg-slate-50"
          >
            Print Summary
          </button>
          {CANCELLABLE_STATUSES.includes(kase.status) && (
            <button
              type="button"
              onClick={handleCancelCase}
              disabled={isBusy}
              className="flex h-[36px] items-center gap-[8px] rounded-[5px] border border-[#F1D2D2] bg-white px-[15px] text-[10px] font-semibold text-[#CB4040] transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busyAction === "cancel" && <Loader2 size={12} className="animate-spin" />}
              Cancel Case
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="mt-[10px] rounded-[6px] border border-red-200 bg-red-50 px-[11px] py-[8px] text-[10px] font-semibold text-red-700">
          {actionError}
        </div>
      )}

      <div className="mt-[18px] grid min-w-0 gap-[16px] xl:grid-cols-[minmax(0,1fr)_270px]">
        <main className="min-w-0 space-y-[13px]">
          {/* Family / request info */}
          <Panel title="Family Details" icon={Users}>
            {request ? (
              <div className="grid gap-x-[16px] gap-y-[11px] p-[12px] sm:grid-cols-2">
                <InfoField label="Requester">
                  {request.requester.name} ({request.requester.relation})
                  <span className="mt-[1px] block font-medium text-slate-500">{request.requester.phone}</span>
                </InfoField>
                <InfoField label="Deceased">
                  {request.deceased.name}
                  {request.deceased.age ? `, ${request.deceased.age} yrs` : ""}
                </InfoField>
                <div className="sm:col-span-2">
                  <InfoField label="Location">
                    {request.location.address}, {request.location.city}, {request.location.state} -{" "}
                    {request.location.pincode}
                    <a
                      href={directionsUrl(
                        request.location.address,
                        request.location.city,
                        request.location.state,
                        request.location.pincode
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-[4px] inline-flex items-center gap-[5px] text-[9px] font-semibold text-[#293681] hover:underline"
                    >
                      <Navigation size={11} /> Get Directions
                    </a>
                  </InfoField>
                </div>
                {request.notes && (
                  <div className="sm:col-span-2">
                    <InfoField label="Notes">{request.notes}</InfoField>
                  </div>
                )}
              </div>
            ) : (
              <p className="p-[12px] text-[9.5px] font-semibold text-[#667085]">Linked request not found.</p>
            )}
          </Panel>

          {/* Verification */}
          {kase.status === "UNDER_VERIFICATION" && (
            <Panel title="Verify Case" icon={ShieldCheck}>
              <div className="grid gap-[10px] p-[12px] sm:grid-cols-2">
                <FormField label="Outcome">
                  <select
                    value={verifyOutcome}
                    onChange={(e) => setVerifyOutcome(e.target.value as VerificationStatus)}
                    className={FIELD_CLASS}
                  >
                    <option value="VERIFIED">Verified</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </FormField>
                <FormField label="Method">
                  <select value={verifyMethod} onChange={(e) => setVerifyMethod(e.target.value)} className={FIELD_CLASS}>
                    <option value="CALL">Phone Call</option>
                    <option value="FIELD_VISIT">Field Visit</option>
                    <option value="DOCUMENT">Document</option>
                    <option value="VERBAL_PENDING_DOCS">Verbal (Docs Pending)</option>
                  </select>
                </FormField>
                <div className="sm:col-span-2">
                  <FormField label="Verification Note *">
                    <textarea
                      rows={2}
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="What was confirmed, and how"
                      className={`${FIELD_CLASS} h-auto py-[7px]`}
                    />
                  </FormField>
                </div>
                <div className="sm:col-span-2">
                  <ActionButton onClick={handleVerify} loading={busyAction === "verify"} disabled={isBusy || !verifyNote.trim()}>
                    Submit Verification
                  </ActionButton>
                </div>
              </div>
            </Panel>
          )}

          {/* Status transition */}
          {transitionOptions.length > 0 && (
            <Panel title="Move Case Forward">
              <div className="p-[12px]">
                <div className="flex flex-wrap items-end gap-[10px]">
                  <div className="w-[230px] max-w-full">
                    <FormField label="New Status">
                      <select
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value as CaseStatus)}
                        className={FIELD_CLASS}
                      >
                        <option value="">Select status...</option>
                        {transitionOptions.map((s) => (
                          <option key={s} value={s}>
                            {CASE_STATUS_META[s].label}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>
                  <ActionButton onClick={handleTransition} loading={busyAction === "transition"} disabled={isBusy || !nextStatus}>
                    Update Status
                  </ActionButton>
                </div>
                {nextStatus === "CLOSED" && (
                  <p className="mt-[8px] text-[8.5px] font-semibold text-[#667085]">
                    Closing requires at least one proof document and no expenses pending approval.
                  </p>
                )}
              </div>
            </Panel>
          )}

          {/* Field tasks dispatched to the mobile app */}
          <Panel
            title={`Field Tasks — Mobile (${kase.tasks?.length ?? 0})`}
            icon={ClipboardList}
            action={
              // Field tasks are assigned once the case has a manager (see Case Manager on the right).
              !caseClosedOut && kase.caseManager ? (
                <Link
                  href={opsHref(`/tasks?case=${encodeURIComponent(kase.caseId)}`)}
                  className="flex h-[22px] items-center rounded-[4px] bg-[#293681] px-[9px] text-[8.5px] font-semibold text-white transition hover:bg-[#1f2a68]"
                >
                  + Assign Task
                </Link>
              ) : undefined
            }
          >
            {(kase.tasks ?? []).map((t) => (
              <Link
                key={t._id}
                href={opsHref("/tasks")}
                className="flex items-center justify-between gap-[10px] border-b border-[#f0f0ec] px-[12px] py-[9px] transition last:border-b-0 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-[9.5px] font-bold text-[#182342]">{t.title}</p>
                  <p className="mt-[1px] truncate text-[8px] font-semibold text-slate-500">
                    {t.taskId} · {t.assigneeName ?? "—"}
                    {t.assigneeType ? ` (${t.assigneeType === "VOLUNTEER" ? "Volunteer" : "Staff"})` : ""}
                    {t.assigneePhone ? ` · ${t.assigneePhone}` : ""} · {t.evidenceCount} proof
                  </p>
                </div>
                <Pill tone={taskTone(t.status)}>
                  {t.status.replace("_", " ")}
                  {t.submitted && t.status === "completed" ? " · submitted" : ""}
                </Pill>
              </Link>
            ))}
            {(kase.tasks ?? []).length === 0 && (
              <EmptyNote>
                No task dispatched yet. Approve the case, then assign staff or a volunteer — the family contacts show in their Family
                Support once a task is assigned.
              </EmptyNote>
            )}
          </Panel>

          {/* Staff-volunteer chats about this case */}
          <CaseTeamChat caseId={kase.caseId} />

          {/* Volunteer assignments */}
          <Panel title={`Volunteers Assigned (${kase.assignments.length})`} icon={HandHeart}>
            {kase.assignments.map((a) => (
              <div
                key={a._id}
                className="flex items-center justify-between gap-[10px] border-b border-[#f0f0ec] px-[12px] py-[9px] last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-[9.5px] font-bold text-[#182342]">
                    {a.volunteerName ?? "—"} · {a.volunteerPhone ?? "—"}
                  </p>
                  <p className="mt-[1px] text-[8px] font-semibold uppercase tracking-wider text-slate-500">{a.role}</p>
                </div>
                <div className="flex shrink-0 items-center gap-[8px]">
                  <Pill tone={ASSIGNMENT_STATUS_META[a.status].tone}>{ASSIGNMENT_STATUS_META[a.status].label}</Pill>
                  {(a.status === "ASSIGNED" || a.status === "ACCEPTED") && (
                    <ActionButton
                      variant="secondary"
                      onClick={() => handleWithdrawAssignment(a._id)}
                      loading={busyAction === `withdraw:${a._id}`}
                      disabled={isBusy}
                    >
                      Withdraw
                    </ActionButton>
                  )}
                </div>
              </div>
            ))}
            {kase.assignments.length === 0 && <EmptyNote>No volunteer assigned yet.</EmptyNote>}

            {canAssignVolunteer ? (
              <div className="flex flex-wrap items-end gap-[10px] border-t border-[#e8e5df] bg-[#fafbfc] p-[12px]">
                <div className="w-[260px] max-w-full">
                  <FormField label="Volunteer">
                    <select
                      value={pickedVolunteerId}
                      onChange={(e) => setPickedVolunteerId(e.target.value)}
                      className={FIELD_CLASS}
                    >
                      <option value="">Select an active volunteer...</option>
                      {activeVolunteers.map((v) => (
                        <option key={v._id} value={v._id}>
                          {v.name} — {v.city} ({v.availability})
                          {v.distanceKm !== null ? ` · ${v.distanceKm} km away` : ""}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>
                <div className="w-[130px]">
                  <FormField label="Role">
                    <select
                      value={assignRole}
                      onChange={(e) => setAssignRole(e.target.value as AssignmentRole)}
                      className={FIELD_CLASS}
                    >
                      <option value="PRIMARY">Primary</option>
                      <option value="SUPPORT">Support</option>
                      <option value="DRIVER">Driver</option>
                    </select>
                  </FormField>
                </div>
                <ActionButton
                  onClick={handleAssignVolunteer}
                  loading={busyAction === "assignVolunteer"}
                  disabled={isBusy || !pickedVolunteerId}
                >
                  Assign
                </ActionButton>
              </div>
            ) : (
              <p className="border-t border-[#e8e5df] bg-[#fafbfc] px-[12px] py-[10px] text-[8.5px] font-semibold text-[#667085]">
                {kase.status === "REJECTED" || kase.status === "CANCELLED"
                  ? "This case is closed out — volunteers can no longer be assigned."
                  : "Verify and approve this case before assigning a volunteer."}
              </p>
            )}
          </Panel>

          {/* Documents */}
          <Panel title={`Documents (${kase.documents.length})`} icon={FileCheck2}>
            {kase.documents.map((doc) => (
              <a
                key={doc._id}
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-[10px] border-b border-[#f0f0ec] px-[12px] py-[9px] transition last:border-b-0 hover:bg-slate-50"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[9.5px] font-bold text-[#182342]">{doc.fileName}</span>
                  {doc.docNo && <span className="whitespace-nowrap text-[8.5px] font-semibold text-slate-500">{doc.docNo}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-[7px] text-[8px] font-semibold uppercase tracking-wider text-slate-500">
                  {doc.docType.replace(/_/g, " ")}
                  {doc.isProof && <Pill tone="success">Proof</Pill>}
                </span>
              </a>
            ))}
            {kase.documents.length === 0 && <EmptyNote>No documents uploaded yet.</EmptyNote>}

            <div className="flex flex-wrap items-end gap-[10px] border-t border-[#e8e5df] bg-[#fafbfc] p-[12px]">
              <input
                type="file"
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                className="text-[9px] font-semibold text-slate-600 file:mr-[8px] file:h-[30px] file:cursor-pointer file:rounded-[5px] file:border file:border-[#E0E5EB] file:bg-white file:px-[11px] file:text-[9px] file:font-semibold file:text-[#172762] hover:file:bg-slate-50"
              />
              <div className="w-[190px] max-w-full">
                <select value={docType} onChange={(e) => setDocType(e.target.value as DocumentType)} className={FIELD_CLASS}>
                  {DOC_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex h-[30px] items-center gap-[6px] text-[9px] font-semibold text-slate-600">
                <input type="checkbox" checked={isProof} onChange={(e) => setIsProof(e.target.checked)} />
                Proof document
              </label>
              <ActionButton onClick={handleUploadDocument} loading={busyAction === "uploadDocument"} disabled={isBusy || !docFile}>
                Upload
              </ActionButton>
            </div>
          </Panel>

          {/* Expenses */}
          <Panel title={`Expenses — Total ${formatCurrency(kase.totalExpense)}`} icon={Receipt}>
            {kase.expenses.map((exp) => (
              <div
                key={exp._id}
                className="flex items-center justify-between gap-[10px] border-b border-[#f0f0ec] px-[12px] py-[9px] last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-[9.5px] font-bold text-[#182342]">
                    {exp.category} — {formatCurrency(exp.amount)}
                  </p>
                  <p className="mt-[1px] truncate text-[8px] font-semibold text-slate-500">
                    {exp.paymentMode} · {formatDateTime(exp.expenseDate)}
                    {exp.payeeName ? ` · ${exp.payeeName}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-[8px]">
                  <Pill tone={EXPENSE_STATUS_META[exp.status].tone}>{EXPENSE_STATUS_META[exp.status].label}</Pill>
                  {exp.status === "SUBMITTED" && (
                    <>
                      <ActionButton
                        variant="secondary"
                        onClick={() => handleDecideExpense(exp._id, "REJECTED")}
                        loading={busyAction === `decide:${exp._id}:REJECTED`}
                        disabled={isBusy}
                      >
                        Reject
                      </ActionButton>
                      <ActionButton
                        onClick={() => handleDecideExpense(exp._id, "APPROVED")}
                        loading={busyAction === `decide:${exp._id}:APPROVED`}
                        disabled={isBusy}
                      >
                        Approve
                      </ActionButton>
                    </>
                  )}
                </div>
              </div>
            ))}
            {kase.expenses.length === 0 && <EmptyNote>No expenses recorded yet.</EmptyNote>}

            <div className="border-t border-[#e8e5df] bg-[#fafbfc] p-[12px]">
              <div className="grid gap-[8px] sm:grid-cols-2 lg:grid-cols-5">
                <select value={expCategoryId} onChange={(e) => setExpCategoryId(e.target.value)} className={FIELD_CLASS}>
                  <option value="">Select category…</option>
                  {expenseCategories
                    .filter((c) => c.isActive)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                </select>
                <input
                  type="number"
                  placeholder="Amount"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className={FIELD_CLASS}
                />
                <input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} className={FIELD_CLASS} />
                <select value={expMode} onChange={(e) => setExpMode(e.target.value as PaymentMode)} className={FIELD_CLASS}>
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Payee (optional)"
                  value={expPayee}
                  onChange={(e) => setExpPayee(e.target.value)}
                  className={FIELD_CLASS}
                />
              </div>
              <div className="mt-[8px]">
                <ActionButton
                  onClick={handleAddExpense}
                  loading={busyAction === "addExpense"}
                  disabled={isBusy || !expCategoryId || !expAmount}
                >
                  Submit Expense
                </ActionButton>
              </div>
            </div>
          </Panel>
        </main>

        {/* RIGHT SIDEBAR */}
        <aside className="flex min-w-0 flex-col gap-[13px]">
          <CaseManagerCard kase={kase} onChanged={load} />
          <SidebarCard title="Case Summary">
            <div className="divide-y divide-[#f0f0ec]">
              <SummaryRow label="Status">
                <Pill tone={statusMeta.tone}>{statusMeta.label}</Pill>
              </SummaryRow>
              <SummaryRow label="Priority">
                <TagBadge style={priorityStyle}>{priorityMeta.label}</TagBadge>
              </SummaryRow>
              <SummaryRow label="City">{kase.city || "—"}</SummaryRow>
              <SummaryRow label="Field Tasks">{kase.tasks?.length ?? 0}</SummaryRow>
              <SummaryRow label="Documents">{kase.documents.length}</SummaryRow>
              <SummaryRow label="Total Expense">{formatCurrency(kase.totalExpense)}</SummaryRow>
            </div>
          </SidebarCard>

          {/* Fills whatever height is left beside the left column, so its bottom lines up with the
              last card there; the entries scroll inside (absolute, so a long list can't stretch the row). */}
          <div
            className="flex min-h-[320px] flex-1 flex-col overflow-hidden rounded-[7px] border border-[#e1e5ec] bg-white"
            style={{ boxShadow: "rgba(0, 0, 0, 0.05) 0px 0px 0px 1px" }}
          >
            <div className="flex h-[32px] shrink-0 items-center border-b border-slate-200/80 bg-[#f0f3f6] px-3">
              <h2 className="text-[11.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">Timeline</h2>
            </div>
            <div className="relative min-h-0 flex-1">
              <div className="absolute inset-0 space-y-[12px] overflow-y-auto overflow-x-hidden px-[12px] pb-[14px] pt-[12px]">
              {kase.timeline.map((entry) => (
                <div key={entry._id} className="relative border-l-2 border-[#E2E6EB] pl-[11px]">
                  <span className="absolute -left-[5px] top-[3px] h-[8px] w-[8px] rounded-full bg-[#c39a43]" />
                  <p className="text-[9.5px] font-bold text-[#182342]">
                    {entry.toStatus
                      ? CASE_STATUS_META[entry.toStatus as CaseStatus]?.label ?? entry.event
                      : entry.event}
                  </p>
                  {entry.note && <p className="mt-[1px] text-[8.5px] font-medium text-slate-600">{entry.note}</p>}
                  <p className="mt-[2px] text-[8px] font-semibold text-slate-500">
                    {formatDateTime(entry.at)} · {entry.visibility === "FAMILY" ? "Visible to family" : "Internal"}
                  </p>
                </div>
              ))}
              {kase.timeline.length === 0 && (
                <p className="py-[8px] text-center text-[9.5px] font-semibold text-[#667085]">No activity yet.</p>
              )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ============================================================
   LOOK & FEEL — same tokens as the Cases list and Field Tasks pages
============================================================ */

const PRIORITY_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  LOW: { bg: "#F4F5F7", color: "#54657E", border: "#E2E5E9" },
  NORMAL: { bg: "#EBF5FF", color: "#2B7BD4", border: "#CCE5FF" },
  HIGH: { bg: "#FFF4ED", color: "#D95D1A", border: "#FCD8C5" },
  CRITICAL: { bg: "#FFF1F2", color: "#BE123C", border: "#FECDD3" },
};

const FIELD_CLASS =
  "h-[30px] w-full rounded-[6px] border border-[#e3e4e0] bg-white px-[10px] text-[9px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#c39a43]";

const BUTTON_BASE =
  "inline-flex h-[30px] shrink-0 items-center justify-center gap-[6px] rounded-[5px] px-[14px] text-[9px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const BUTTON_VARIANTS = {
  primary: "bg-[#293681] text-white shadow-[0_2px_5px_rgba(41,54,129,0.2)] hover:bg-[#1f2a68]",
  secondary: "border border-[#E0E5EB] bg-white text-[#172762] hover:bg-slate-50",
} as const;

function taskTone(status: string) {
  if (status === "completed") return "success";
  if (status === "overdue" || status === "declined") return "danger";
  if (status === "pending") return "pending";
  return "progress";
}

function Panel({
  title,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="overflow-hidden rounded-[7px] border border-[#E2E6EB] bg-white"
      style={{ boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px" }}
    >
      <div className="flex h-[34px] items-center justify-between gap-[10px] border-b border-[#e8e5df] bg-[#233D4D] px-[12px] text-white">
        <h2 className="flex min-w-0 items-center gap-[7px] truncate text-[8.5px] font-bold uppercase tracking-wider text-white">
          {Icon && <Icon size={12} className="shrink-0" />}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function InfoField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-[2px] text-[8px] font-bold uppercase tracking-wider text-[#667085]">{label}</p>
      <div className="text-[9.5px] font-bold leading-[1.45] text-[#182342]">{children}</div>
    </div>
  );
}

function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-[3px] block text-[8px] font-bold uppercase tracking-wider text-[#667085]">{label}</span>
      {children}
    </label>
  );
}

function ActionButton({
  children,
  onClick,
  loading,
  disabled,
  variant = "primary",
}: {
  children: ReactNode;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: keyof typeof BUTTON_VARIANTS;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]}`}
    >
      {loading && <Loader2 size={11} className="animate-spin" />}
      {children}
    </button>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="px-[12px] py-[14px] text-center text-[9px] font-semibold text-[#667085]">{children}</p>;
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-[10px] px-[12px] py-[8px]">
      <span className="text-[8px] font-bold uppercase tracking-wider text-[#667085]">{label}</span>
      <span className="text-right text-[9.5px] font-bold text-[#182342]">{children}</span>
    </div>
  );
}
