"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RegisterScreen, { type ScreenSpec } from "@/components/dashboards/super-admin/RegisterScreen";
import FinanceRecordModal, { LedgerModal, QueueFilterModal, type FinanceKind } from "@/components/dashboards/super-admin/FinanceRecordModal";
import { useNotice } from "@/components/dashboards/super-admin/kit";
import { saRoutes } from "@/components/dashboards/super-admin/routes";
import { financeQueueRow, useFinanceScreen } from "@/lib/crm/useFinanceScreen";
import { downloadCsv } from "@/lib/crm/useRecordActions";
import { records, text } from "@/lib/crm/data";

/** SA-039 — Finance Command Centre */
const spec: ScreenSpec = {
  code: "SA-039",
  title: "Finance Command Centre",
  active: "finance-donations",
  kpis: [
    { value: "—", label: "Donations · FY", tone: "blue" },
    { value: "—", label: "Expenses · FY", tone: "green" },
    { value: "—", label: "Income less expenses", tone: "orange" },
    { value: "—", label: "Pending approvals", tone: "purple" },
    { value: "—", label: "Reconciliation due", tone: "blue" },
    { value: "—", label: "Open exceptions", tone: "green" },
  ],
  tabs: ["Overview", "Expenses", "Budgets", "Reconciliation", "Fund utilisation"],
  register: {
    title: "Financial control queue",
    columns: [
      { label: "Reference", w: 110 },
      { label: "Category", w: 180 },
      { label: "Amount", w: 100 },
      { label: "Owner / donor", w: 120 },
      { label: "Review", w: 120 },
      { label: "Status", w: 115, pill: true },
    ],
    rows: [],
    actions: ["Open selected", "Review expenses", "Open reconciliation", "View budget"],
  },
  side: {
    title: "Financial safeguards",
    rows: [],
    actions: ["View funds", "View history"],
  },
  lower: {
    title: "Expense workflow",
    kind: "flow5",
    steps: ["Request", "Verify", "Approve", "Pay", "Reconcile"],
    rows: [],
  },
  safeguards: {
    title: "Fund & budget controls",
    rows: [],
  },
};

/** Which queue items each tab shows. */
const TAB_KIND: Record<string, string> = { Overview: "ALL", Expenses: "EXPENSE", Budgets: "BUDGET", Reconciliation: "DONATION" };

export default function SA039FinanceCommand() {
  const notice = useNotice();
  const router = useRouter();
  const { wired, selectedIndex, setSelectedIndex, summary, reloadAll, can } = useFinanceScreen(spec, notice.show);
  const [kindFilter, setKindFilter] = useState("ALL");
  const [openItem, setOpenItem] = useState<{ kind: FinanceKind; id: string } | null>(null);
  const [dialog, setDialog] = useState<null | "filter" | "ledger">(null);

  const queue = records(summary?.queue).filter((q) => kindFilter === "ALL" || text(q.kind, "") === kindFilter);
  const keys = queue.map((q) => `${text(q.kind, "")}:${text(q.id, "")}`);
  const filterLabel = kindFilter === "ALL" ? "" : ` · ${kindFilter === "EXPENSE" ? "expenses" : kindFilter === "BUDGET" ? "budgets" : "donations"}`;
  const screen: ScreenSpec = {
    ...wired,
    register: {
      ...wired.register,
      title: `Financial control queue${filterLabel}`,
      rows: queue.map(financeQueueRow),
      keys,
      empty: summary ? (kindFilter === "ALL" ? "Nothing waiting: no expenses, budgets or donations need review." : "Nothing of this kind is waiting.") : "Loading…",
    },
  };

  const openKey = (key?: string) => {
    if (!key) return;
    const [kind, id] = key.split(":");
    if (id && (kind === "EXPENSE" || kind === "BUDGET" || kind === "DONATION")) setOpenItem({ kind, id });
  };

  const onAction = (action: string) => {
    switch (action) {
      case "Open selected":
        if (!keys.length) notice.show("The queue is empty.");
        else openKey(keys[selectedIndex] ?? keys[0]);
        return;
      case "Review expenses":
        router.push(saRoutes.caseExpenses);
        return;
      case "Open reconciliation":
        router.push(saRoutes.donationReceipts);
        return;
      case "View budget":
        router.push(saRoutes.budgetControl);
        return;
      case "View funds":
        router.push(saRoutes.fundUtilisation);
        return;
      case "View history":
        setDialog("ledger");
        return;
      case "Filter":
        setDialog("filter");
        return;
      case "Export":
        if (!queue.length) {
          notice.show("Nothing to export.");
          return;
        }
        downloadCsv(`finance-queue-${new Date().toISOString().slice(0, 10)}`, spec.register.columns.map((c) => c.label), queue.map(financeQueueRow));
        notice.show(`Exported ${queue.length} row(s).`);
        return;
      default:
        notice.show(`${action}: not available on this screen.`);
    }
  };

  const onTabChange = (tab: string) => {
    if (tab === "Fund utilisation") {
      router.push(saRoutes.fundUtilisation);
      return;
    }
    setKindFilter(TAB_KIND[tab] ?? "ALL");
    setSelectedIndex(0);
  };

  return (
    <>
      <RegisterScreen
        spec={screen}
        selectedIndex={selectedIndex}
        onSelectRow={(i, key) => {
          setSelectedIndex(i);
          openKey(key);
        }}
        onAction={onAction}
        onTabChange={onTabChange}
      />
      {openItem && (
        <FinanceRecordModal
          kind={openItem.kind}
          id={openItem.id}
          can={can}
          show={notice.show}
          onClose={() => setOpenItem(null)}
          onChanged={reloadAll}
        />
      )}
      {dialog === "ledger" && <LedgerModal onClose={() => setDialog(null)} />}
      {dialog === "filter" && <QueueFilterModal value={kindFilter} onPick={(k) => { setKindFilter(k); setSelectedIndex(0); }} onClose={() => setDialog(null)} />}
      {notice.node}
    </>
  );
}
