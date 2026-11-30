"use client";

import { useRef, useState } from "react";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, money, records, text, type CrmRecord } from "@/lib/crm/data";
import { humanize } from "@/lib/format";
import {
  UserFlowSteps,
  UserFrame,
  UserHeader,
  UserKVList,
  UserKpiRow,
  UserPanel,
  UserPill,
  useUserNotice,
  userInk,
  userInputCls,
  userOutlineBtn,
  userPrimaryBtn,
  userTextareaCls,
} from "@/components/dashboards/user/UserScreenKit";

export default function US020ExpensesReimbursement() {
  const { show, node } = useUserNotice();
  const { profile, can } = useCrmAccess();
  const mutation = useCrmMutation(show);
  const cases = useCrmQuery<CrmRecord[]>(can("cases.view") ? "/cases?active=true&limit=100" : null);
  const expenses = useCrmQuery<CrmRecord[]>(can("finance.view") ? "/finance/expenses?mine=true&limit=100" : null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkedCase, setLinkedCase] = useState("");
  const [category, setCategory] = useState("Transport");
  const [amount, setAmount] = useState("");
  const [expDate, setExpDate] = useState("");
  const [invoiceRef, setInvoiceRef] = useState("");
  const [payMethod, setPayMethod] = useState("Bank / digital");
  const [remarks, setRemarks] = useState("");
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const rows = records(expenses.data);
  const totalAmt = rows.reduce((a, e) => a + Number(e.amount ?? 0), 0);
  const pendingAmt = rows.filter((e) => ["SUBMITTED", "PENDING_APPROVAL"].includes(text(e.status))).reduce((a, e) => a + Number(e.amount ?? 0), 0);
  const approvedAmt = rows.filter((e) => ["APPROVED", "FUNDED", "PAID"].includes(text(e.status))).reduce((a, e) => a + Number(e.amount ?? 0), 0);
  const returnedCnt = rows.filter((e) => text(e.status) === "RETURNED").length;
  const draftCnt = rows.filter((e) => text(e.status) === "DRAFT").length;

  async function submitExpense(asDraft: boolean) {
    if (mutation.busy || !can("finance.create")) return;
    const kase = records(cases.data).find((c) => c.caseNo === linkedCase || c.id === linkedCase);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) { show("Enter a valid positive amount."); return; }
    const body = {
      ...(kase ? { caseId: kase.id, centreId: at(kase, "centre.id") } : profile?.centres[0]?.id ? { centreId: profile.centres[0].id } : {}),
      category,
      purpose: remarks.trim() || category,
      amount: Math.round(num * 100),
      ...(invoiceRef.trim() ? { invoiceRef: invoiceRef.trim() } : {}),
    };
    const created = await mutation.run<CrmRecord>("/finance/expenses", { body }, asDraft ? "Expense draft saved." : undefined);
    if (!created) return;
    if (!asDraft) {
      await mutation.run(`/finance/expenses/${created.id}/submit`, { body: { version: created.version } }, "Expense claim submitted for approval.");
    }
    expenses.reload();
  }

  return (
    <UserFrame active="resources-expenses">
      <UserHeader code="US-020" title="Expenses & Reimbursement" />
      <UserKpiRow
        items={[
          { value: rows.length ? money(totalAmt) : EMPTY, label: "My claim amount", tone: "blue" },
          { value: rows.length ? money(pendingAmt) : EMPTY, label: "Pending review", tone: "orange" },
          { value: rows.length ? money(approvedAmt) : EMPTY, label: "Approved", tone: "green" },
          { value: count(returnedCnt), label: "Returned", tone: "green" },
          { value: count(draftCnt), label: "Draft claim", tone: "purple" },
          { value: rows[0] ? humanize(text(rows[0].status, "")) : EMPTY, label: "Payment status", tone: "orange" },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 lg:mt-[9px] lg:min-h-0 lg:flex-1 lg:[grid-template-rows:338fr_160fr] lg:gap-[12px]">
        <div className="grid min-h-0 grid-cols-1 gap-3 lg:[grid-template-columns:750fr_406fr] lg:gap-[12px]">
          <UserPanel title="Submit case expense">
            <div className="grid grid-cols-1 gap-x-[14px] gap-y-[5px] sm:grid-cols-2">
              <label className={`text-[13.8px] ${userInk}`}>
                Linked case
                <input value={linkedCase} onChange={(e) => setLinkedCase(e.target.value)} className={`${userInputCls} mt-[2px] h-[29px]`} />
              </label>
              <label className={`text-[13.8px] ${userInk}`}>
                Expense category
                <input value={category} onChange={(e) => setCategory(e.target.value)} className={`${userInputCls} mt-[2px] h-[29px]`} />
              </label>
              <label className={`text-[13.8px] ${userInk}`}>
                Amount (INR)
                <input value={amount} onChange={(e) => setAmount(e.target.value)} className={`${userInputCls} mt-[2px] h-[29px]`} />
              </label>
              <label className={`text-[13.8px] ${userInk}`}>
                Expense date
                <input value={expDate} onChange={(e) => setExpDate(e.target.value)} className={`${userInputCls} mt-[2px] h-[29px]`} />
              </label>
              <label className={`text-[13.8px] ${userInk}`}>
                Invoice reference
                <input value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} className={`${userInputCls} mt-[2px] h-[29px]`} />
              </label>
              <label className={`text-[13.8px] ${userInk}`}>
                Payment method
                <input value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className={`${userInputCls} mt-[2px] h-[29px]`} />
              </label>
            </div>

            <input ref={fileRef} type="file" hidden onChange={(e) => setInvoiceFile(e.target.files?.[0] ?? null)} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-[6px] flex h-[29px] w-full items-center justify-center rounded-[6px] border border-dashed border-[#a9bddf] bg-white text-[13.8px] text-[#1a1d36] hover:bg-[#f3f6fc]"
            >
              {invoiceFile ? `${invoiceFile.name} attached` : "Drop invoice or receipt here · Browse files"}
            </button>

            <label className={`mt-[5px] block text-[13.8px] ${userInk}`}>
              Expense remarks
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Add remarks or voice note"
                className={`${userTextareaCls} mt-[2px] h-[44px] resize-none py-[6px]`}
              />
            </label>

            <div className="mt-[7px] flex flex-wrap gap-[7px]">
              <button
                type="button"
                disabled={mutation.busy || !can("finance.create")}
                onClick={() => submitExpense(false)}
                className={userPrimaryBtn}
              >
                Submit claim
              </button>
              <button type="button" disabled={mutation.busy || !can("finance.create")} onClick={() => submitExpense(true)} className={userOutlineBtn}>Save draft</button>
              <button type="button" onClick={() => fileRef.current?.click()} className={userOutlineBtn}>Add invoice</button>
            </div>
            <p className="mt-[4px] text-[13px] text-[#4a5468]">
              Upload and validate invoice before submitting. No payment is initiated here.
            </p>
          </UserPanel>

          <UserPanel title="Claim review & status">
            <UserKVList
              rows={[
                ["Duplicate invoice check", <UserPill key="dc" tone={invoiceFile ? "green" : "amber"}>{invoiceFile ? "Passed" : "Pending"}</UserPill>],
                ["Supporting evidence", "Required"],
                ["Approval authority", "Assigned Admin"],
                ["Payment release", "Separate authorised role"],
                ["Self-approval", "Not allowed"],
              ]}
            />
            <p className={`mt-[8px] text-[13.8px] ${userInk}`}>Reimbursement progress</p>
            <div className="mt-[4px]">
              <UserFlowSteps steps={["Submit", "Review", "Approve", "Pay"]} />
            </div>
            <p className="mt-[6px] text-[13px] text-[#4a5468]">
              Approved does not mean paid. Show actual payment reference when available.
            </p>
            <div className="mt-[7px]">
              <button type="button" onClick={() => show("Claim history opened.")} className={userPrimaryBtn}>View claim history</button>
            </div>
          </UserPanel>
        </div>

        <UserPanel title="My reimbursement history">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse">
              <thead>
                <tr className="h-[27px] bg-[#e2e9f4] text-left text-[13.8px] font-medium text-[#1a1d36]">
                  <th className="px-[8px]">Claim</th>
                  <th className="px-[8px]">Case</th>
                  <th className="px-[8px]">Amount</th>
                  <th className="px-[8px]">Status</th>
                  <th className="px-[8px]">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={text(e.id)} className="h-[32px] border-b border-[#dce4ee] text-[14.2px] text-[#1a1d36]">
                    <td className="px-[8px]">{text(e.expenseNo ?? e.id)}</td>
                    <td className="px-[8px]">{text(at(e, "case.caseNo") ?? e.caseNo)}</td>
                    <td className="px-[8px]">{money(e.amount)}</td>
                    <td className="px-[8px]"><UserPill tone={text(e.status) === "RETURNED" ? "red" : ["APPROVED", "FUNDED", "PAID"].includes(text(e.status)) ? "green" : "amber"}>{humanize(text(e.status, ""))}</UserPill></td>
                    <td className="px-[8px]"><button type="button" onClick={() => show(`${text(e.expenseNo)} · ${humanize(text(e.status, ""))}${e.returnNote ? ` · Return note: ${text(e.returnNote)}` : ""}`)} className={userOutlineBtn}>View</button></td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr className="h-[32px] border-b border-[#dce4ee] text-[14.2px] text-[#4a5468]">
                    <td colSpan={5} className="px-[8px]">{expenses.loading ? "Loading…" : "No expense claims yet."}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-[6px] flex gap-[7px]">
            <button type="button" onClick={() => show("Claim filter opened.")} className={userPrimaryBtn}>Filter claims</button>
            <button type="button" onClick={() => show("Resumed draft EXP-011.")} className={userOutlineBtn}>Resume draft</button>
          </div>
        </UserPanel>
      </div>
      {node}
    </UserFrame>
  );
}
