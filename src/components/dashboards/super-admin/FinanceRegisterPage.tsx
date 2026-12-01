"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RegisterScreen, { type ScreenSpec } from "./RegisterScreen";
import FinanceRecordModal, { LedgerModal, type FinanceKind } from "./FinanceRecordModal";
import { useNotice } from "./kit";
import { saRoutes } from "./routes";
import { useFinanceScreen } from "@/lib/crm/useFinanceScreen";
import { downloadCsv } from "@/lib/crm/useRecordActions";

/**
 * SA-040 … SA-045 finance registers. Clicking a row opens the record's detail popup; buttons that
 * act on "the selected record" open the same popup (with the backend-valid actions for its state);
 * navigation buttons go to the screen that owns the work. Screen-specific create actions stay in
 * useFinanceScreen.
 */

/** Buttons that open the selected row's detail popup. */
const OPEN_SELECTED = new Set([
  "View donor",
  "Review payment",
  "Issue eligible receipt",
  "Match transaction",
  "Issue receipt",
  "Review refund",
  "Review unmatched",
  "Review evidence",
  "Payment reference",
  "Review approval",
  "View budget",
]);

/** Buttons that go to another screen. */
const NAVIGATE: Record<string, string> = {
  "Request clarification": saRoutes.approvals,
  "Review approval limits": saRoutes.approvals,
  "Payment authority": saRoutes.approvals,
  "Receipt history": saRoutes.donorManagement,
  "Refund history": saRoutes.donationReceipts,
  "View funds": saRoutes.fundUtilisation,
  "Review restrictions": saRoutes.fundUtilisation,
  "Restricted funds": saRoutes.fundUtilisation,
};

/** Buttons that show the fund ledger. */
const LEDGER = new Set(["View history", "View ledger", "Fund ledger"]);

export default function FinanceRegisterPage({ spec }: { spec: ScreenSpec }) {
  const notice = useNotice();
  const router = useRouter();
  const { wired, selectedIndex, setSelectedIndex, onAction, reloadAll, can } = useFinanceScreen(spec, notice.show);
  const [openItem, setOpenItem] = useState<{ kind: FinanceKind; id: string } | null>(null);
  const [ledger, setLedger] = useState(false);
  const keys = wired.register.keys ?? [];

  const openKey = (key?: string) => {
    if (!key) return false;
    const [kind, id] = key.split(":");
    if (!id || (kind !== "EXPENSE" && kind !== "BUDGET" && kind !== "DONATION")) return false;
    setOpenItem({ kind, id });
    return true;
  };

  const act = (action: string) => {
    if (OPEN_SELECTED.has(action) && keys.length) {
      openKey(keys[selectedIndex] ?? keys[0]);
      return;
    }
    if (OPEN_SELECTED.has(action) && !keys.length && wired.register.keys) {
      notice.show("There is no record to open yet.");
      return;
    }
    if (NAVIGATE[action]) {
      router.push(NAVIGATE[action]);
      return;
    }
    if (LEDGER.has(action)) {
      setLedger(true);
      return;
    }
    if (action === "Export") {
      if (!wired.register.rows.length) return notice.show("Nothing to export.");
      downloadCsv(`${spec.code}-${new Date().toISOString().slice(0, 10)}`, wired.register.columns.map((c) => c.label), wired.register.rows);
      notice.show(`Exported ${wired.register.rows.length} row(s).`);
      return;
    }
    if (action === "Filter") {
      notice.show("Type in the search box to filter the register.");
      return;
    }
    void onAction(action);
  };

  return (
    <>
      <RegisterScreen
        spec={wired}
        selectedIndex={selectedIndex}
        onSelectRow={(i, key) => {
          setSelectedIndex(i);
          openKey(key);
        }}
        onAction={act}
      />
      {openItem && <FinanceRecordModal kind={openItem.kind} id={openItem.id} can={can} show={notice.show} onClose={() => setOpenItem(null)} onChanged={reloadAll} />}
      {ledger && <LedgerModal onClose={() => setLedger(false)} />}
      {notice.node}
    </>
  );
}
