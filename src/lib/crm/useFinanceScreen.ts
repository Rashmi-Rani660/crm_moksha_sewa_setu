"use client";

import { useState } from "react";
import { authorizedRequest } from "@/lib/api/authorized";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, money, reason, records, text, type CrmRecord } from "./data";
import { humanize, shortDateTime } from "@/lib/format";
import type { ScreenSpec } from "@/components/dashboards/super-admin/RegisterScreen";

const rupeesIn = (promptText: string): number | null => {
  const raw = window.prompt(promptText)?.trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

/** One row of the SA-039 financial control queue (expense, budget or website donation). */
export function financeQueueRow(q: CrmRecord): string[] {
  return [
    text(q.reference ?? q.id),
    humanize(text(q.category, "")),
    q.amount === null || q.amount === undefined ? EMPTY : money(q.amount),
    text(q.owner, EMPTY),
    humanize(text(q.review, "")),
    humanize(text(q.status, "")),
  ];
}

export function useFinanceScreen(spec: ScreenSpec, show: (msg: string) => void) {
  const { can } = useCrmAccess();
  const mutation = useCrmMutation(show);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const canView = can("finance.view");

  const summary = useCrmQuery<CrmRecord>(canView ? "/finance/summary" : null);
  const donSummary = useCrmQuery<CrmRecord>(canView && ["SA-039", "SA-040", "SA-041"].includes(spec.code) ? "/finance/donations/summary" : null);
  const expenses = useCrmQuery<CrmRecord[]>(canView && ["SA-039", "SA-042", "SA-043"].includes(spec.code) ? "/finance/expenses?limit=100" : null);
  const donations = useCrmQuery<CrmRecord[]>(canView && ["SA-040", "SA-041"].includes(spec.code) ? "/finance/donations?limit=100" : null);
  const donors = useCrmQuery<CrmRecord[]>(canView && spec.code === "SA-040" ? "/finance/donors?limit=100" : null);
  const budgets = useCrmQuery<CrmRecord[]>(canView && ["SA-039", "SA-043"].includes(spec.code) ? "/finance/budgets?limit=100" : null);
  const csr = useCrmQuery<CrmRecord[]>(canView && spec.code === "SA-044" ? "/finance/csr?limit=100" : null);
  const funds = useCrmQuery<CrmRecord[]>(canView && ["SA-039", "SA-045"].includes(spec.code) ? "/finance/funds?limit=100" : null);
  const utilisation = useCrmQuery<CrmRecord>(canView && spec.code === "SA-045" ? "/finance/fund-utilisation" : null);

  const s = summary.data;
  const ds = donSummary.data;
  const expRows = records(expenses.data);
  const donRows = records(donations.data);
  const budRows = records(budgets.data);
  const csrRows = records(csr.data);
  const fundRows = records(funds.data);

  const reloadAll = () => {
    summary.reload();
    donSummary.reload();
    expenses.reload();
    donations.reload();
    donors.reload();
    budgets.reload();
    csr.reload();
    funds.reload();
    utilisation.reload();
  };

  let wired: ScreenSpec = spec;

  if (spec.code === "SA-039") {
    // GET /finance/summary: { fy, donations: donationSummary, income, expensesPaid, incomeLessExpenses, expenses: {submitted, awaitingPayment, …}, budgets, queue }
    const fy = text(s?.fy, "");
    const sub = fy ? `Live · FY ${fy}` : "Live data";
    const pendingAmt = Number(at(s, "expenses.submitted.amount") ?? 0) + Number(at(s, "expenses.awaitingPayment.amount") ?? 0);
    const pendingCount = Number(at(s, "expenses.submitted.count") ?? 0) + Number(at(s, "expenses.awaitingPayment.count") ?? 0);
    const reconDue = at(s, "donations.reconciliationDue");
    const queue = records(s?.queue);
    const restricted = fundRows.filter((f) => f.restricted === true).length;
    const available = fundRows.reduce((a, f) => a + Number(f.balance ?? 0), 0);
    const budgetTotal = Number(at(s, "budgets.budget") ?? 0);
    const budgetSpent = Number(at(s, "budgets.posted") ?? 0);
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: s ? money(at(s, "donations.donationsThisYear") ?? 0) : EMPTY, sub: `${count(at(s, "donations.donationCountThisYear"))} successful donations` },
        { ...spec.kpis[1], value: s ? money(s.expensesPaid ?? 0) : EMPTY, sub: "Paid this FY" },
        { ...spec.kpis[2], value: s && s.incomeLessExpenses !== null && s.incomeLessExpenses !== undefined ? money(s.incomeLessExpenses) : EMPTY, sub },
        { ...spec.kpis[3], value: s ? money(pendingAmt) : EMPTY, sub: `${count(pendingCount)} expense(s)` },
        { ...spec.kpis[4], value: s ? count(reconDue) : EMPTY, sub: "Donations to match" },
        { ...spec.kpis[5], value: s ? count(at(s, "donations.openExceptions") ?? 0) : EMPTY, label: "Open exceptions", sub: "Settlement issues" },
      ],
      register: {
        ...spec.register,
        rows: queue.map(financeQueueRow),
        keys: queue.map((q) => `${text(q.kind, "")}:${text(q.id, "")}`),
        empty: summary.loading ? "Loading…" : "Nothing waiting: no expenses, budgets or donations need review.",
      },
      side: {
        ...spec.side,
        rows: [
          ["Offline / cash donations", `${count(at(s, "donations.offlineDonationsThisYear") ?? 0)} this FY`],
          ["Accounting sync", "Not connected"],
          ["Restricted funds", fundRows.length ? `${count(restricted)} of ${count(fundRows.length)} funds` : EMPTY],
          ["Available funds", fundRows.length ? money(available) : EMPTY],
          ["Self-approval", "Blocked"],
          ["Financial year", fy || EMPTY],
        ],
      },
      lower: spec.lower.kind === "flow5" ? {
        ...spec.lower,
        rows: [
          ["Pending expense approvals", s ? `${money(pendingAmt)} · ${count(pendingCount)}` : EMPTY],
          ["Unmatched transactions", s ? count(reconDue) : EMPTY],
        ],
      } : spec.lower,
      safeguards: spec.safeguards
        ? {
            ...spec.safeguards,
            rows: [
              ["Pending expense approvals", s ? money(pendingAmt) : EMPTY],
              ["Unmatched transactions", s ? count(reconDue) : EMPTY],
              ["Receipts pending", s ? count(at(s, "donations.receiptsPending") ?? 0) : EMPTY],
              ["Budget utilisation", budgetTotal ? `${Math.round((budgetSpent / budgetTotal) * 100)}% of ${money(budgetTotal)}` : "No approved budget"],
            ],
          }
        : spec.safeguards,
    };
  } else if (spec.code === "SA-040") {
    // GET /finance/donations/summary: { fy, donationsThisYear, donationCountThisYear, newDonorsThisYear, reconciliationDue, receiptsPending, openExceptions, refundsToReverse, offlineDonationsThisYear }
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: ds ? money(ds.donationsThisYear ?? 0) : EMPTY, sub: `${count(ds?.donationCountThisYear)} successful · FY ${text(ds?.fy, "")}` },
        { ...spec.kpis[1], value: count(records(donors.data).length), sub: `${count(ds?.newDonorsThisYear)} new this FY` },
        { ...spec.kpis[2], value: count(ds?.reconciliationDue), sub: "To match with bank" },
        { ...spec.kpis[3], value: count(ds?.receiptsPending), sub: "Successful, no receipt" },
        { ...spec.kpis[4], value: count(ds?.openExceptions), sub: `${count(ds?.refundsToReverse)} refund(s) to reverse` },
        { ...spec.kpis[5], value: count(ds?.offlineDonationsThisYear ?? 0), sub: "Offline this FY" },
      ],
      register: {
        ...spec.register,
        rows: donRows.map((d) => [
          `${shortDateTime(text(d.createdAt, ""))}`,
          at(d, "donor.anonymous") === true ? "Anonymous" : text(at(d, "donor.name"), EMPTY),
          `${humanize(text(d.cause, ""))} · ${humanize(text(d.type, ""))}`,
          money(d.amount),
          text(at(d, "receipt.receiptNo") ?? humanize(text(d.receiptState, ""))),
          `${humanize(text(d.status, ""))} · ${humanize(text(at(d, "reconciliation.state"), ""))}`,
        ]),
      },
    };
  } else if (spec.code === "SA-041") {
    const sel = donRows[selectedIndex] ?? donRows[0];
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(donRows.filter((d) => at(d, "receipt.receiptNo")).length), sub: "Receipts issued (listed)" },
        { ...spec.kpis[1], value: ds ? money(ds.donationsThisYear ?? 0) : EMPTY, sub: `FY ${text(ds?.fy, "")}` },
        { ...spec.kpis[2], value: count(ds?.reconciliationDue), sub: "To match with bank" },
        { ...spec.kpis[3], value: count(ds?.receiptsPending), sub: "Successful, no receipt" },
        { ...spec.kpis[4], value: count(ds?.refundsToReverse ?? ds?.openExceptions), sub: "Refunds / exceptions" },
        { ...spec.kpis[5], value: count(ds?.openExceptions), label: "Open exceptions", sub: "Settlement issues" },
      ],
      register: {
        ...spec.register,
        rows: donRows.map((d) => [
          `${text(at(d, "donor.name"), "Donor")} · ${shortDateTime(text(d.createdAt, ""))}`,
          humanize(text(d.type, "")),
          money(d.amount),
          humanize(text(at(d, "reconciliation.state"), "Unreviewed")),
          text(at(d, "receipt.receiptNo") ?? humanize(text(d.receiptState, ""))),
          humanize(text(d.status, "")),
        ]),
      },
      side: {
        ...spec.side,
        title: sel ? `Reconciliation · ${text(at(sel, "receipt.receiptNo") ?? at(sel, "donor.name"))}` : spec.side.title,
      },
      lower: spec.lower.kind === "list" ? {
        ...spec.lower,
        rows: [
          ["Unmatched settlements", count(ds?.reconciliationDue)],
          ["Receipts pending", count(ds?.receiptsPending)],
          ["Refund under review", count(ds?.refundsToReverse ?? ds?.openExceptions)],
        ],
      } : spec.lower,
    };
  } else if (spec.code === "SA-042") {
    const sel = expRows[selectedIndex] ?? expRows[0];
    const approved = expRows.filter((e) => ["APPROVED", "FUNDED", "PAID"].includes(text(e.status))).length;
    const pending = expRows.filter((e) => ["SUBMITTED", "PENDING_APPROVAL"].includes(text(e.status))).length;
    const returned = expRows.filter((e) => text(e.status) === "RETURNED").length;
    const pendingAmt = expRows.filter((e) => ["SUBMITTED", "PENDING_APPROVAL"].includes(text(e.status))).reduce((a, e) => a + Number(e.amount ?? 0), 0);
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(expRows.length) },
        { ...spec.kpis[1], value: count(approved) },
        { ...spec.kpis[2], value: count(pending) },
        { ...spec.kpis[3], value: count(returned) },
        { ...spec.kpis[4], value: expRows.length ? money(pendingAmt) : EMPTY },
        { ...spec.kpis[5], value: expRows.length ? `${Math.round((expRows.filter((e) => !!e.caseId || !!at(e, "case.id")).length / expRows.length) * 100)}%` : EMPTY },
      ],
      register: {
        ...spec.register,
        rows: expRows.map((e) => [
          text(e.expenseNo ?? e.id),
          text(at(e, "case.caseNo") ?? e.caseNo),
          text(e.category ?? e.purpose),
          money(e.amount),
          text(at(e, "claimant.name") ?? at(e, "createdBy.name")),
          humanize(text(e.status, "")),
        ]),
      },
      side: sel ? {
        ...spec.side,
        title: `Selected claim · ${text(sel.expenseNo ?? sel.id)}`,
        rows: [
          ["Linked case", text(at(sel, "case.caseNo") ?? sel.caseNo)],
          ["Amount", money(sel.amount)],
          ["Supporting bill", records(sel.documents).length ? `${records(sel.documents).length} file(s)` : text(sel.invoiceRef ?? EMPTY)],
          ["Cost centre", text(at(sel, "centre.name"))],
          ["Return note", text(sel.returnNote ?? "—")],
          ["Payment status", humanize(text(sel.status, ""))],
        ],
      } : spec.side,
    };
  } else if (spec.code === "SA-043") {
    const totalBudget = budRows.reduce((a, b) => a + Number(b.totalAmount ?? b.amount ?? 0), 0);
    const totalSpent = budRows.reduce((a, b) => a + Number(b.spentAmount ?? b.utilisedAmount ?? 0), 0);
    const pct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: budRows.length ? money(totalBudget) : EMPTY },
        { ...spec.kpis[1], value: budRows.length ? money(totalSpent) : EMPTY },
        { ...spec.kpis[2], value: budRows.length ? `${pct}%` : EMPTY },
        { ...spec.kpis[3], value: count(budRows.filter((b) => text(b.status) === "PENDING_APPROVAL").length) },
        { ...spec.kpis[4], value: count(expRows.filter((e) => ["SUBMITTED", "PENDING_APPROVAL"].includes(text(e.status))).length) },
        { ...spec.kpis[5], value: count(budRows.filter((b) => Number(b.spentAmount ?? 0) > Number(b.totalAmount ?? 0)).length) },
      ],
      register: {
        ...spec.register,
        rows: budRows.map((b) => [
          text(b.budgetNo ?? b.code ?? b.id),
          text(b.name ?? b.category ?? at(b, "centre.name")),
          money(b.totalAmount ?? b.amount),
          text(at(b, "createdBy.name")),
          text(at(b, "approvedBy.name") ?? "Independent"),
          humanize(text(b.status, "")),
        ]),
      },
      lower: spec.lower.kind === "bars" ? {
        ...spec.lower,
        bars: [
          { label: "Posted expenses", value: budRows.length ? `${money(totalSpent)} · ${pct}%` : EMPTY, pct },
          { label: "Remaining budget", value: budRows.length ? `${money(Math.max(0, totalBudget - totalSpent))} · ${Math.max(0, 100 - pct)}%` : EMPTY, pct: Math.max(0, 100 - pct) },
        ],
      } : spec.lower,
    };
  } else if (spec.code === "SA-044") {
    const sel = csrRows[selectedIndex] ?? csrRows[0];
    const proposed = csrRows.reduce((a, c) => a + Number(c.proposedAmount ?? 0), 0);
    const confirmed = csrRows.reduce((a, c) => a + Number(c.committedAmount ?? c.confirmedAmount ?? 0), 0);
    const received = csrRows.reduce((a, c) => a + Number(c.receivedAmount ?? 0), 0);
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(csrRows.length) },
        { ...spec.kpis[1], value: count(csrRows.filter((c) => /REVIEW|DILIGENCE/i.test(text(c.stage))).length) },
        { ...spec.kpis[2], value: count(csrRows.filter((c) => text(c.stage) === "ACTIVE").length) },
        { ...spec.kpis[3], value: count(csrRows.filter((c) => !!c.reportDue).length) },
        { ...spec.kpis[4], value: count(csrRows.filter((c) => !!c.renewalDue).length) },
        { ...spec.kpis[5], value: count(csrRows.filter((c) => text(c.stage) === "PROSPECT").length) },
      ],
      register: {
        ...spec.register,
        rows: csrRows.map((c) => [
          text(c.csrNo ?? c.code ?? c.id),
          text(c.organisationName ?? c.name),
          humanize(text(c.stage ?? c.status, "")),
          text(c.purpose),
          text(at(c, "owner.name") ?? "Unassigned"),
          humanize(text(c.nextAction ?? c.diligenceStatus ?? c.stage, "")),
        ]),
      },
      side: sel ? {
        ...spec.side,
        title: `Selected partnership · ${text(sel.csrNo ?? sel.id)}`,
        rows: [
          ["Partner", text(sel.organisationName ?? sel.name)],
          ["Stage", humanize(text(sel.stage, ""))],
          ["Funding restriction", text(sel.purpose)],
          ["Commitment", money(sel.committedAmount ?? sel.proposedAmount)],
          ["Reporting owner", text(at(sel, "owner.name"))],
          ["Due diligence", humanize(text(sel.diligenceStatus ?? "Pending", ""))],
        ],
      } : spec.side,
      lower: spec.lower.kind === "list" ? {
        ...spec.lower,
        rows: [
          ["Proposed funding", csrRows.length ? money(proposed) : EMPTY],
          ["Confirmed funding", csrRows.length ? money(confirmed) : EMPTY],
          ["Received funding", csrRows.length ? money(received) : EMPTY],
        ],
      } : spec.lower,
    };
  } else if (spec.code === "SA-045") {
    const u = utilisation.data;
    const utilRows = records(u?.funds ?? fundRows);
    const totalIncome = utilRows.reduce((a, f) => a + Number(f.income ?? f.receivedAmount ?? 0), 0);
    const totalExpense = utilRows.reduce((a, f) => a + Number(f.expense ?? f.spentAmount ?? 0), 0);
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: utilRows.length ? money(totalIncome) : EMPTY },
        { ...spec.kpis[1], value: utilRows.length ? money(totalExpense) : EMPTY },
        { ...spec.kpis[2], value: utilRows.length ? money(totalIncome - totalExpense) : EMPTY },
        { ...spec.kpis[3], value: count(utilRows.filter((f) => f.restricted).length) },
        { ...spec.kpis[4], value: count(s?.reportsDue) },
        { ...spec.kpis[5], value: utilRows.length ? "Reconciled" : EMPTY },
      ],
      register: {
        ...spec.register,
        rows: utilRows.map((f) => [
          text(f.code ?? f.name ?? f.id),
          text(f.purpose ?? f.name),
          money(f.income ?? f.receivedAmount),
          money(f.expense ?? f.spentAmount),
          money(Number(f.income ?? f.receivedAmount ?? 0) - Number(f.expense ?? f.spentAmount ?? 0)),
          humanize(text(f.status ?? "ACTIVE", "")),
        ]),
      },
      lower: spec.lower.kind === "bars" ? {
        ...spec.lower,
        title: `Purpose-wise expense · ${utilRows.length ? money(totalExpense) : EMPTY}`,
        bars: utilRows.slice(0, 4).map((f) => {
          const exp = Number(f.expense ?? f.spentAmount ?? 0);
          const pct = totalExpense > 0 ? Math.round((exp / totalExpense) * 1000) / 10 : 0;
          return { label: text(f.name ?? f.purpose), value: money(exp), pct };
        }),
      } : spec.lower,
    };
  }

  // Record id per register row, so a click opens that exact record (FinanceRecordModal).
  const keyed = (kind: string, rows: CrmRecord[]) => rows.map((r) => `${kind}:${text(r.id, "")}`);
  if (spec.code === "SA-040" || spec.code === "SA-041") wired = { ...wired, register: { ...wired.register, keys: keyed("DONATION", donRows), empty: donations.loading ? "Loading…" : "No donations yet." } };
  else if (spec.code === "SA-042") wired = { ...wired, register: { ...wired.register, keys: keyed("EXPENSE", expRows), empty: expenses.loading ? "Loading…" : "No expense claims yet." } };
  else if (spec.code === "SA-043") wired = { ...wired, register: { ...wired.register, keys: keyed("BUDGET", budRows), empty: budgets.loading ? "Loading…" : "No budgets yet." } };

  async function onAction(action: string) {
    if (mutation.busy) return;
    if (spec.code === "SA-041") {
      const sel = donRows[selectedIndex] ?? donRows[0];
      if (!sel) return;
      if (action === "Match transaction" && can("finance.edit")) {
        const bankRef = window.prompt("Bank settlement reference:")?.trim();
        if (!bankRef) return;
        await mutation.run(`/finance/donations/${sel.id}/reconcile`, { body: { version: sel.version, bankReference: bankRef } }, "Donation reconciled.");
        reloadAll();
      } else if (action === "Review refund" && can("finance.approve")) {
        const note = reason("Reversal reason (min 5 chars):"); if (!note) return;
        await mutation.run(`/finance/donations/${sel.id}/reverse`, { body: { version: sel.version, reason: note } }, "Donation reversal submitted.");
        reloadAll();
      } else if (action === "Review unmatched" && can("finance.edit")) {
        const note = reason("Exception note (min 5 chars):"); if (!note) return;
        await mutation.run(`/finance/donations/${sel.id}/exception`, { body: { version: sel.version, reason: note } }, "Exception logged.");
        reloadAll();
      }
      return;
    }
    if (spec.code === "SA-042") {
      const sel = expRows[selectedIndex] ?? expRows[0];
      if (action === "Create claim" && can("finance.create")) {
        const casesRes = await authorizedRequest<CrmRecord[]>("/cases?active=true&limit=50");
        const kase = casesRes.data[0];
        const purpose = window.prompt("Expense category / purpose:")?.trim();
        const amount = rupeesIn("Amount (INR):");
        if (!purpose || amount === null) return;
        await mutation.run("/finance/expenses", { body: { ...(kase ? { caseId: kase.id, centreId: at(kase, "centre.id") } : {}), category: purpose, purpose, amount } }, "Expense claim created.");
        reloadAll();
      } else if (sel && action === "Review evidence") {
        const st = text(sel.status);
        if (st === "DRAFT" && can("finance.create")) {
          await mutation.run(`/finance/expenses/${sel.id}/submit`, { body: { version: sel.version } }, "Expense submitted for approval.");
          reloadAll();
        } else if (st === "SUBMITTED" && can("finance.approve")) {
          const mode = window.prompt("Action: fund, return, or cancel")?.trim().toLowerCase();
          if (mode === "fund") await mutation.run(`/finance/expenses/${sel.id}/fund`, { body: { version: sel.version } }, "Expense funded.");
          else if (mode === "return") { const note = reason(); if (note) await mutation.run(`/finance/expenses/${sel.id}/return`, { body: { version: sel.version, reason: note } }, "Expense returned."); }
          reloadAll();
        } else if (st === "FUNDED" && can("finance.approve")) {
          const ref = window.prompt("Payment reference:")?.trim();
          if (ref) { await mutation.run(`/finance/expenses/${sel.id}/pay`, { body: { version: sel.version, paymentReference: ref } }, "Expense marked paid."); reloadAll(); }
        } else {
          show(`${text(sel.expenseNo)} · ${humanize(st)} · ${money(sel.amount)}`);
        }
      }
      return;
    }
    if (spec.code === "SA-043") {
      const sel = budRows[selectedIndex] ?? budRows[0];
      if (action === "View budget" && can("finance.approve")) {
        const name = window.prompt("New budget name (leave blank to inspect):")?.trim();
        if (name) {
          const amount = rupeesIn("Budget amount (INR):");
          if (amount !== null) {
            await mutation.run("/finance/budgets", { body: { name, totalAmount: amount, financialYear: "2026-27" } }, "Budget created.");
            reloadAll();
          }
        } else if (sel) {
          show(`${text(sel.name)} · ${money(sel.totalAmount)} · ${humanize(text(sel.status, ""))}`);
        }
      } else if (action === "Review approval" && sel && can("finance.approve")) {
        if (text(sel.status) === "DRAFT") {
          await mutation.run(`/finance/budgets/${sel.id}/submit`, { body: { version: sel.version } }, "Budget submitted for approval.");
          reloadAll();
        }
      }
      return;
    }
    if (spec.code === "SA-044") {
      const sel = csrRows[selectedIndex] ?? csrRows[0];
      if (action === "Add prospect" && can("finance.create")) {
        const organisationName = window.prompt("Partner organisation name:")?.trim();
        const purpose = window.prompt("Purpose:")?.trim();
        const proposedAmount = rupeesIn("Proposed funding (INR):");
        if (!organisationName || !purpose || proposedAmount === null) return;
        await mutation.run("/finance/csr", { body: { organisationName, purpose, proposedAmount } }, "CSR prospect created.");
        reloadAll();
      } else if (action === "Review proposal" && sel && can("finance.edit")) {
        const stage = window.prompt("New stage (PROSPECT, DILIGENCE, PROPOSAL, ACTIVE, CLOSED):", text(sel.stage, ""))?.trim().toUpperCase();
        if (stage) {
          await mutation.run(`/finance/csr/${sel.id}/stage`, { body: { version: sel.version, stage } }, "CSR stage updated.");
          reloadAll();
        }
      }
      return;
    }
    if (spec.code === "SA-045") {
      if (action === "View ledger" && can("finance.view")) {
        const ledger = await authorizedRequest<CrmRecord[]>("/finance/ledger?limit=20");
        show(ledger.data.slice(0, 5).map((l) => `${text(l.reference ?? l.type)}: ${money(l.amount)}`).join("\n") || "No ledger entries yet.");
      }
      return;
    }
    show(`"${action}" is not connected yet on this screen.`);
  }

  return { wired, selectedIndex, setSelectedIndex, onAction, mutation, canView, summary: s, reloadAll, can };
}
