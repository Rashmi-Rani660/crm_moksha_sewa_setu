"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, EMPTY, money, records, text, type CrmRecord } from "@/lib/crm/data";
import { humanize, shortDateTime } from "@/lib/format";
import { saRoutes } from "./routes";

/**
 * Detail popup for one record of the finance control queue (SA-039): an expense claim, a budget
 * or a website donation. Shows the full record and the actions the backend allows for its state.
 */

export type FinanceKind = "EXPENSE" | "BUDGET" | "DONATION";

const ink = "text-[#0b0c36]";
const btn = "inline-flex h-[34px] items-center justify-center rounded-[6px] px-[14px] text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${btn} bg-[linear-gradient(90deg,#086eed_0%,#093cdd_100%)] text-white`;
const outline = `${btn} border border-[#c9d2e0] bg-white ${ink} hover:bg-[#f3f6fc]`;
const field = `h-[36px] w-full rounded-[6px] border border-[#c9d2e0] bg-white px-[10px] text-[15px] outline-none focus:border-[#5b7fe0] ${ink}`;

export function Modal({ title, sub, onClose, children, wide = false }: { title: string; sub?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[55] flex items-start justify-center overflow-y-auto bg-[rgba(11,12,54,0.45)] p-4 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${wide ? "max-w-[900px]" : "max-w-[720px]"} rounded-[10px] bg-white shadow-[0_20px_60px_rgba(0,0,0,0.3)]`}>
        <div className="flex items-start gap-3 border-b border-[#dce4ee] px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className={`text-[20px] font-semibold ${ink}`}>{title}</h2>
            {sub && <p className="mt-[2px] text-[14.5px] text-[#4a5468]">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-[6px] p-1 text-[#4a5468] hover:bg-[#f3f6fc]">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-3 border-b border-[#eef2f7] py-[7px]">
          <dt className="shrink-0 text-[14.5px] text-[#4a5468]">{k}</dt>
          <dd className={`text-right text-[14.8px] font-medium ${ink} break-words`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className={`mb-1 text-[16px] font-semibold ${ink}`}>{title}</h3>
      {children}
    </section>
  );
}

function Label({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[14.5px] text-[#4a5468]">
      {label}
      {children}
    </label>
  );
}

const date = (v: unknown) => (text(v, "") ? shortDateTime(text(v, "")) : EMPTY);
const today = () => new Date().toISOString().slice(0, 10);

type Form = null | "reconcile" | "exception" | "clear" | "reverse" | "fund" | "return" | "pay";

export default function FinanceRecordModal({
  kind,
  id,
  can,
  show,
  onClose,
  onChanged,
}: {
  kind: FinanceKind;
  id: string;
  can: (permission: string) => boolean;
  show: (msg: string) => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const path = kind === "EXPENSE" ? `/finance/expenses/${id}` : kind === "BUDGET" ? `/finance/budgets/${id}` : `/finance/donations/${id}`;
  const rec = useCrmQuery<CrmRecord>(path);
  const funds = useCrmQuery<CrmRecord[]>("/finance/funds?limit=100");
  const mutation = useCrmMutation(show);
  const [form, setForm] = useState<Form>(null);
  const [v, setV] = useState<Record<string, string>>({});
  const set = (k: string) => (e: { target: { value: string } }) => setV((cur) => ({ ...cur, [k]: e.target.value }));
  const d = rec.data;
  const fundRows = records(funds.data).filter((f) => text(f.status, "ACTIVE") === "ACTIVE");

  const open = (f: Form, initial: Record<string, string> = {}) => {
    setForm(f);
    setV(initial);
  };
  const submit = async (url: string, body: CrmRecord, ok: string) => {
    const res = await mutation.run<CrmRecord>(url, { body }, ok);
    if (res !== undefined) {
      setForm(null);
      rec.reload();
      onChanged();
    }
  };

  const title = kind === "EXPENSE" ? `Expense ${text(d?.expenseNo, "")}` : kind === "BUDGET" ? `Budget ${text(d?.budgetNo, "")}` : `Donation ${text(at(d, "receipt.receiptNo"), `DON-${id.slice(-6).toUpperCase()}`)}`;

  let body: ReactNode = <p className="py-6 text-center text-[15px] text-[#4a5468]">{rec.error ?? "Loading…"}</p>;
  let actions: ReactNode = null;

  if (d && kind === "DONATION") {
    const recon = at(d, "reconciliation") as CrmRecord | undefined;
    const state = text(recon?.state, "UNREVIEWED");
    const exception = at(recon, "exception") as CrmRecord | null | undefined;
    body = (
      <>
        <Rows
          rows={[
            ["Amount", money(d.amount)],
            ["Payment status", humanize(text(d.status, ""))],
            ["Cause", humanize(text(d.cause, ""))],
            ["Type", humanize(text(d.type, ""))],
            ["Donated on", date(d.createdAt)],
            ["Dedication", text(at(d, "dedication.name") ?? d.dedication, EMPTY)],
          ]}
        />
        <Section title="Donor">
          <Rows
            rows={[
              ["Name", at(d, "donor.anonymous") === true ? `${text(at(d, "donor.name"))} (asked to stay anonymous)` : text(at(d, "donor.name"))],
              ["Email", text(at(d, "donor.email"))],
              ["Mobile", text(at(d, "donor.phone"))],
            ]}
          />
        </Section>
        <Section title="Receipt & reconciliation">
          <Rows
            rows={[
              ["Receipt", text(at(d, "receipt.receiptNo"), humanize(text(d.receiptState, "")))],
              ["Receipt issued", date(at(d, "receipt.issuedAt"))],
              ["Reconciliation", humanize(state)],
              ["Bank reference", text(recon?.bankReference)],
              ["Settled on", date(recon?.settledOn)],
              ["Posted to fund", text(at(recon, "fund.name"), text(at(d, "suggestedFund.name"), EMPTY) !== EMPTY ? `Suggested: ${text(at(d, "suggestedFund.name"))}` : EMPTY)],
              ...(exception ? ([["Exception", `${humanize(text(exception.kind, ""))} · ${text(exception.note, "")}`]] as [string, ReactNode][]) : []),
            ]}
          />
        </Section>
        <Section title="Payment gateway">
          {records(d.payments).length === 0 ? (
            <p className="text-[14.5px] text-[#4a5468]">No gateway transactions recorded.</p>
          ) : (
            <table className="w-full text-[14.2px]">
              <thead>
                <tr className="bg-[#e2e9f4] text-left">
                  {["Gateway", "Order", "Payment", "Amount", "Status", "At"].map((h) => <th key={h} className="px-2 py-1 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {records(d.payments).map((p, i) => (
                  <tr key={i} className="border-b border-[#eef2f7]">
                    <td className="px-2 py-1">{text(p.gateway)}</td>
                    <td className="px-2 py-1 break-all">{text(p.orderId)}</td>
                    <td className="px-2 py-1 break-all">{text(p.paymentId)}</td>
                    <td className="px-2 py-1">{money(p.amount)}</td>
                    <td className="px-2 py-1">{humanize(text(p.status, ""))}</td>
                    <td className="px-2 py-1">{date(p.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      </>
    );
    const editable = can("finance.edit");
    const success = text(d.status, "") === "SUCCESS";
    actions = (
      <>
        {success && state !== "MATCHED" && state !== "REVERSED" && (
          <button type="button" disabled={!editable} className={primary} onClick={() => open("reconcile", { settledOn: today(), fundId: text(at(d, "suggestedFund.id"), "") })}>Match with bank</button>
        )}
        {state !== "EXCEPTION" && state !== "REVERSED" && (
          <button type="button" disabled={!editable} className={outline} onClick={() => open("exception", { kind: state === "MATCHED" ? "REFUND_REVIEW" : "UNMATCHED" })}>{state === "MATCHED" ? "Flag for refund review" : "Flag exception"}</button>
        )}
        {state === "EXCEPTION" && <button type="button" disabled={!editable} className={outline} onClick={() => open("clear")}>Clear exception</button>}
        {at(recon, "refundedAfterPosting") === true && <button type="button" disabled={!can("finance.approve")} className={outline} onClick={() => open("reverse")}>Reverse posting</button>}
        <Link href={saRoutes.donorManagement} className={outline}>All donations</Link>
      </>
    );
  }

  if (d && kind === "EXPENSE") {
    const st = text(d.status, "");
    body = (
      <>
        <Rows
          rows={[
            ["Title", text(d.title)],
            ["Category", humanize(text(d.categoryCode, ""))],
            ["Amount", money(d.amount)],
            ["Estimate", d.estimate === undefined ? EMPTY : money(d.estimate)],
            ["Expense date", date(d.expenseDate)],
            ["Status", humanize(st)],
            ["Payee", text(at(d, "payee.name"))],
            ["Payee mobile", text(at(d, "payee.mobile"))],
            ["Invoice no.", text(d.invoiceNo)],
            ["Bills attached", text(d.bills, "0")],
            ["Fund", text(at(d, "fund.name"))],
            ["Budget check", at(d, "budgetCheck.state") ? `${humanize(text(at(d, "budgetCheck.state"), ""))} · ${money(at(d, "budgetCheck.available"))} available` : EMPTY],
            ["Centre", text(at(d, "centre.name"))],
            ["Case", text(at(d, "case.caseNo"))],
          ]}
        />
        <Section title="Trail">
          <Rows
            rows={[
              ["Submitted by", `${text(at(d, "submittedBy.name"))} · ${date(d.submittedAt)}`],
              ["Approved by", at(d, "approvedBy") ? `${text(at(d, "approvedBy.name"))} · ${date(d.approvedAt)}` : EMPTY],
              ["Paid", at(d, "payment") ? `${humanize(text(at(d, "payment.mode"), ""))} · ${text(at(d, "payment.reference"))} · ${date(at(d, "payment.paidAt"))}` : EMPTY],
              ...(d.returnNote ? ([["Return note", text(d.returnNote)]] as [string, ReactNode][]) : []),
              ...(d.rejectionReason ? ([["Rejection reason", text(d.rejectionReason)]] as [string, ReactNode][]) : []),
            ]}
          />
        </Section>
      </>
    );
    const approver = can("finance.approve");
    actions = (
      <>
        {st === "SUBMITTED" && <Link href={saRoutes.approvals} className={primary}>Approve / reject in Central Approvals</Link>}
        {st === "SUBMITTED" && <button type="button" disabled={!approver} className={outline} onClick={() => open("fund", { fundId: text(at(d, "fund.id"), "") })}>Change fund</button>}
        {st === "SUBMITTED" && <button type="button" disabled={!approver} className={outline} onClick={() => open("return")}>Return to submitter</button>}
        {st === "APPROVED" && <button type="button" disabled={!approver} className={primary} onClick={() => open("pay", { mode: "BANK_TRANSFER" })}>Mark as paid</button>}
        <Link href={saRoutes.caseExpenses} className={outline}>All expenses</Link>
      </>
    );
  }

  if (d && kind === "BUDGET") {
    const u = at(d, "utilisation") as CrmRecord | undefined;
    body = (
      <Rows
        rows={[
          ["Title", text(d.title)],
          ["Category", humanize(text(d.categoryCode, ""))],
          ["Scope", d.centre ? text(at(d, "centre.name")) : "Organisation"],
          ["Financial year", text(d.fy)],
          ["Approved amount", money(d.amount)],
          ["Proposed amount", d.proposedAmount === undefined ? EMPTY : money(d.proposedAmount)],
          ["Status", humanize(text(d.status, ""))],
          ["Spent (posted)", money(u?.posted)],
          ["Committed", money(u?.committed)],
          ["Pending claims", money(u?.pending)],
          ["Uncommitted", money(u?.uncommitted)],
          ["Utilised", u?.utilisedPct === undefined ? EMPTY : `${text(u.utilisedPct)}%${u.overBudget ? " · over budget" : ""}`],
          ["Note", text(d.note)],
        ]}
      />
    );
    actions = (
      <>
        {text(d.status, "") === "PENDING_APPROVAL" || d.proposedAmount !== undefined ? <Link href={saRoutes.approvals} className={primary}>Decide in Central Approvals</Link> : null}
        <Link href={saRoutes.budgetControl} className={outline}>Open Budget Control</Link>
      </>
    );
  }

  const version = Number(d?.version ?? 0);
  const fundSelect = (
    <Label label="Fund">
      <select className={field} value={v.fundId ?? ""} onChange={set("fundId")}>
        <option value="">Choose a fund</option>
        {fundRows.map((f) => (
          <option key={text(f.id)} value={text(f.id)}>{`${text(f.code, "")} · ${text(f.name)}`}</option>
        ))}
      </select>
    </Label>
  );
  const reasonBox = (label = "Reason (at least 5 characters)") => (
    <Label label={label}>
      <textarea className={`${field} h-[80px] py-2`} value={v.reason ?? ""} onChange={set("reason")} />
    </Label>
  );

  let formNode: ReactNode = null;
  if (form && d) {
    const cfg: Record<Exclude<Form, null>, { title: string; fields: ReactNode; go: () => void; ready: boolean }> = {
      reconcile: {
        title: "Match with bank settlement",
        fields: (
          <>
            <Label label="Bank / settlement reference"><input className={field} value={v.bankReference ?? ""} onChange={set("bankReference")} /></Label>
            <Label label="Settled on"><input type="date" max={today()} className={field} value={v.settledOn ?? ""} onChange={set("settledOn")} /></Label>
            {fundSelect}
            <Label label="Note (optional)"><input className={field} value={v.note ?? ""} onChange={set("note")} /></Label>
          </>
        ),
        ready: !!v.bankReference?.trim() && !!v.settledOn,
        go: () => submit(`/finance/donations/${id}/reconcile`, { bankReference: v.bankReference.trim(), settledOn: v.settledOn, ...(v.fundId ? { fundId: v.fundId } : {}), ...(v.note?.trim() ? { note: v.note.trim() } : {}) }, "Donation matched and posted to the fund."),
      },
      exception: {
        title: "Flag a reconciliation exception",
        fields: (
          <>
            <Label label="Exception type">
              <select className={field} value={v.kind ?? "UNMATCHED"} onChange={set("kind")}>
                {(text(at(d, "reconciliation.state"), "") === "MATCHED" ? ["REFUND_REVIEW"] : ["UNMATCHED", "AMOUNT_MISMATCH", "REFUND_REVIEW", "DUPLICATE", "OTHER"]).map((k) => <option key={k} value={k}>{humanize(k)}</option>)}
              </select>
            </Label>
            {reasonBox("Note (at least 5 characters)")}
          </>
        ),
        ready: (v.reason ?? "").trim().length >= 5,
        go: () => submit(`/finance/donations/${id}/exception`, { kind: v.kind ?? "UNMATCHED", note: v.reason.trim() }, "Exception logged."),
      },
      clear: { title: "Clear the exception", fields: reasonBox(), ready: (v.reason ?? "").trim().length >= 5, go: () => submit(`/finance/donations/${id}/clear-exception`, { reason: v.reason.trim() }, "Exception cleared.") },
      reverse: { title: "Reverse the fund posting (refunded donation)", fields: reasonBox(), ready: (v.reason ?? "").trim().length >= 5, go: () => submit(`/finance/donations/${id}/reverse`, { reason: v.reason.trim() }, "Posting reversed.") },
      fund: { title: "Charge this expense to another fund", fields: fundSelect, ready: !!v.fundId, go: () => submit(`/finance/expenses/${id}/fund`, { version, fundId: v.fundId }, "Fund updated.") },
      return: { title: "Return to the submitter", fields: reasonBox(), ready: (v.reason ?? "").trim().length >= 5, go: () => submit(`/finance/expenses/${id}/return`, { version, reason: v.reason.trim() }, "Expense returned to the submitter.") },
      pay: {
        title: "Record the payment",
        fields: (
          <>
            <Label label="Payment mode">
              <select className={field} value={v.mode ?? "BANK_TRANSFER"} onChange={set("mode")}>
                {["BANK_TRANSFER", "UPI", "CHEQUE", "CASH"].map((m) => <option key={m} value={m}>{humanize(m)}</option>)}
              </select>
            </Label>
            <Label label="Payment reference (UTR / cheque no.)"><input className={field} value={v.reference ?? ""} onChange={set("reference")} /></Label>
          </>
        ),
        ready: !!v.reference?.trim(),
        go: () => submit(`/finance/expenses/${id}/pay`, { version, mode: v.mode ?? "BANK_TRANSFER", reference: v.reference.trim() }, "Expense marked as paid."),
      },
    };
    const c = cfg[form];
    formNode = (
      <div className="mt-4 rounded-[8px] border border-[#c9d2e0] bg-[#f7f9fd] p-4">
        <h3 className={`mb-3 text-[16px] font-semibold ${ink}`}>{c.title}</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{c.fields}</div>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className={outline} onClick={() => setForm(null)}>Cancel</button>
          <button type="button" className={primary} disabled={!c.ready || mutation.busy} onClick={c.go}>{mutation.busy ? "Saving…" : "Save"}</button>
        </div>
      </div>
    );
  }

  return (
    <Modal title={title} sub={d ? `${humanize(kind)} · ${humanize(text(d.status, ""))}` : undefined} onClose={onClose}>
      {body}
      {formNode}
      {actions && !form && <div className="mt-5 flex flex-wrap justify-end gap-2">{actions}</div>}
    </Modal>
  );
}

/** "View history": the latest fund ledger postings. */
export function LedgerModal({ onClose }: { onClose: () => void }) {
  const ledger = useCrmQuery<CrmRecord[]>("/finance/ledger?limit=50");
  const rows = records(ledger.data);
  return (
    <Modal title="Fund ledger · latest postings" sub="Every rupee posted to a fund, newest first" onClose={onClose} wide>
      {ledger.loading ? (
        <p className="py-6 text-center text-[15px] text-[#4a5468]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-[15px] text-[#4a5468]">No postings yet. Donations appear here once they are matched with the bank.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[14.2px]">
            <thead>
              <tr className="bg-[#e2e9f4] text-left">
                {["Entry", "Date", "Fund", "Type", "Amount", "Balance after", "Narration"].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={text(r.id)} className="border-b border-[#eef2f7]">
                  <td className="px-2 py-1.5">{text(r.entryNo)}</td>
                  <td className="px-2 py-1.5">{date(r.at)}</td>
                  <td className="px-2 py-1.5">{text(at(r, "fund.name"), text(at(r, "fund.code")))}</td>
                  <td className="px-2 py-1.5">{humanize(text(r.type, ""))}</td>
                  <td className="px-2 py-1.5">{money(r.amount)}</td>
                  <td className="px-2 py-1.5">{money(r.balanceAfter)}</td>
                  <td className="px-2 py-1.5">{text(r.narration)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Link href={saRoutes.fundUtilisation} className={outline}>Open Fund Utilisation</Link>
      </div>
    </Modal>
  );
}

/** Filter for the queue: which kinds of items to show. */
export function QueueFilterModal({ value, onPick, onClose }: { value: string; onPick: (v: string) => void; onClose: () => void }) {
  const options: [string, string][] = [
    ["ALL", "Everything waiting"],
    ["EXPENSE", "Expense claims"],
    ["BUDGET", "Budgets awaiting approval"],
    ["DONATION", "Website donations to reconcile"],
  ];
  return (
    <Modal title="Filter the queue" onClose={onClose}>
      <div className="flex flex-col gap-2">
        {options.map(([k, label]) => (
          <button key={k} type="button" onClick={() => { onPick(k); onClose(); }} className={`${k === value ? primary : outline} !justify-start`}>
            {label}
          </button>
        ))}
      </div>
    </Modal>
  );
}
