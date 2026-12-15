"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, Phone, UserCog } from "lucide-react";
import { SidebarCard } from "@/ops/components/ui/ListKit";
import { casesApi } from "@/ops/lib/casesApi";
import { errorMessage } from "@/ops/lib/errorMessage";
import { managersApi, type CaseManager } from "@/ops/lib/managersApi";
import { useOpsMe } from "@/ops/lib/useOpsMe";
import type { CaseDetail } from "@/ops/lib/types";

const CLOSED = ["CLOSED", "REJECTED", "CANCELLED"];

/**
 * Who runs this case. The CRM office gives a new case to a case manager (or hands it over to another,
 * with the reason); the manager then turns it into field tasks and closes it.
 */
export default function CaseManagerCard({ kase, onChanged }: { kase: CaseDetail; onChanged: () => Promise<void> }) {
  const me = useOpsMe();
  const [managers, setManagers] = useState<CaseManager[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const current = kase.caseManager ?? null;
  const closed = CLOSED.includes(kase.status);
  const canAssign = Boolean(me?.canAssignCases) && !closed;
  const handover = Boolean(current);
  const showForm = canAssign && (editing || !current);

  useEffect(() => {
    if (!showForm || managers) return;
    managersApi
      .list()
      .then((list) => setManagers(list.filter((m) => m.status === "ACTIVE" && m.cmsUserId)))
      .catch((e) => setError(errorMessage(e) || "Could not load the case managers"));
  }, [showForm, managers]);

  const save = async () => {
    if (!picked) return setError("Choose a case manager");
    if (handover && !note.trim()) return setError("Write why the case is handed over");
    setBusy(true);
    setError("");
    try {
      await casesApi.assignManager(kase._id, picked, note.trim() || undefined);
      setEditing(false);
      setPicked("");
      setNote("");
      setManagers(null);
      await onChanged();
    } catch (e) {
      setError(errorMessage(e) || "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidebarCard title="Case Manager">
      <div className="space-y-[10px] p-[12px] text-[12px]">
        {current ? (
          <div className="flex items-center gap-[9px]">
            <span className="grid h-[32px] w-[32px] shrink-0 place-items-center rounded-full bg-[#eef2ff] text-[#293681]">
              <UserCog size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-[#0f172a]">
                {current.name}
                {me?.isCaseManager && me.cmsUserId === current._id ? <span className="ml-[6px] text-[10px] font-semibold text-[#23714a]">(You)</span> : null}
              </p>
              {current.phone ? (
                <a href={`tel:${current.phone}`} className="flex items-center gap-[4px] text-[11px] text-[#475569] hover:text-[#293681]">
                  <Phone size={11} /> {current.phone}
                </a>
              ) : null}
            </div>
            {canAssign && !editing ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex items-center gap-[4px] rounded-[5px] border border-[#d6dbe4] px-[8px] py-[4px] text-[11px] font-semibold text-[#293681] hover:bg-[#f5f7fb]"
              >
                <ArrowRightLeft size={12} /> Change
              </button>
            ) : null}
          </div>
        ) : (
          <p className="rounded-[6px] border border-[#fde2c4] bg-[#fff8ef] px-[9px] py-[7px] text-[11.5px] font-semibold text-[#b45309]">
            No manager yet{canAssign ? " — choose one so field tasks can be assigned" : ""}
          </p>
        )}

        {showForm ? (
          <div className="space-y-[8px] border-t border-[#f0f0ec] pt-[10px]">
            <select
              value={picked}
              onChange={(e) => setPicked(e.target.value)}
              disabled={busy || !managers}
              className="h-[32px] w-full rounded-[6px] border border-[#d6dbe4] bg-white px-[8px] text-[12px] text-[#0f172a] outline-none focus:border-[#293681]"
            >
              <option value="">{managers ? (managers.length ? "Choose a case manager" : "No active case manager") : "Loading managers…"}</option>
              {(managers ?? [])
                .filter((m) => m.cmsUserId !== current?._id)
                .map((m) => (
                  <option key={m.crmUserId} value={m.cmsUserId!}>
                    {m.name} · {m.openCases} open case{m.openCases === 1 ? "" : "s"}
                  </option>
                ))}
            </select>
            {handover ? (
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Why is the case handed over? (required)"
                className="w-full resize-none rounded-[6px] border border-[#d6dbe4] px-[8px] py-[6px] text-[12px] outline-none focus:border-[#293681]"
              />
            ) : null}
            {error ? <p className="text-[11px] font-medium text-[#c62828]">{error}</p> : null}
            <div className="flex gap-[6px]">
              <button
                type="button"
                onClick={save}
                disabled={busy || !picked}
                className="h-[30px] flex-1 rounded-[6px] bg-[#293681] text-[12px] font-semibold text-white hover:bg-[#1f2a68] disabled:opacity-50"
              >
                {busy ? "Saving…" : handover ? "Hand over" : "Assign manager"}
              </button>
              {editing ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setError("");
                  }}
                  disabled={busy}
                  className="h-[30px] rounded-[6px] border border-[#d6dbe4] px-[10px] text-[12px] font-semibold text-[#475569] hover:bg-[#f5f7fb]"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </div>
        ) : error ? (
          <p className="text-[11px] font-medium text-[#c62828]">{error}</p>
        ) : null}
      </div>
    </SidebarCard>
  );
}
