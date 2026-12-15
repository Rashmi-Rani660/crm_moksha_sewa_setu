"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { BriefcaseBusiness, MapPin, X } from "lucide-react";
import { opsHref, opsPage, type OpsRole } from "@/ops/opsRoutes";
import { managersApi, type ManagerInboxCase } from "@/ops/lib/managersApi";
import { useOpsMe } from "@/ops/lib/useOpsMe";
import { markDone, readDone, useAlarmBell } from "./alertBell";

/** How often the CRM asks for newly given cases while a case manager is signed in. */
const POLL_MS = 5000;

function desktopAlert(c: ManagerInboxCase) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const n = new Notification(`New case for you: ${c.caseId}${c.priority === "CRITICAL" ? " — CRITICAL" : ""}`, {
      body: `${c.requesterName ?? "Family"}${c.deceasedName ? ` · for ${c.deceasedName}` : ""} · ${c.city ?? ""}`,
      tag: `case-${c._id}`,
    });
    n.onclick = () => window.focus();
  } catch {
    /* notifications not available */
  }
}

/**
 * Case manager alerts: when a case is given to the signed-in case manager (a verifier converting a
 * request, or the office assigning it), a popup on every CRM page with the alert bell, until they open
 * the case or press OK. Answered popups stay answered after a reload.
 */
export default function ManagerAlerts({ role }: { role: string }) {
  const me = useOpsMe();
  const router = useRouter();
  const active = Boolean(me?.isCaseManager) && (role === "admin" || role === "super-admin");
  const userId = me?.crmUserId ?? "";
  const [popups, setPopups] = useState<ManagerInboxCase[]>([]);
  const seen = useRef<Set<string>>(new Set());
  const baseTitle = useRef<string>("");

  const poll = useCallback(async () => {
    let inbox;
    try {
      inbox = await managersApi.inbox();
    } catch {
      return;
    }
    const done = readDone("case", userId);
    const fresh = inbox.cases.filter((c) => !seen.current.has(c._id) && !done.has(c._id));
    fresh.forEach((c) => seen.current.add(c._id));
    fresh.forEach(desktopAlert);
    const still = new Set(inbox.cases.map((c) => c._id));
    setPopups((current) => [...current.filter((p) => still.has(p._id)), ...fresh.filter((c) => !current.some((p) => p._id === c._id))]);
  }, [userId]);

  useEffect(() => {
    if (!active) return;
    void (async () => {
      await poll();
    })();
    const t = window.setInterval(() => void poll(), POLL_MS);
    return () => window.clearInterval(t);
  }, [active, poll]);

  useAlarmBell(active && popups.length > 0);

  // Tab title shows how many new cases wait.
  useEffect(() => {
    if (!active) return;
    if (!baseTitle.current) baseTitle.current = document.title.replace(/^\(\d+\) New case · /, "");
    document.title = popups.length ? `(${popups.length}) New case · ${baseTitle.current}` : baseTitle.current;
  }, [active, popups.length]);

  if (!active || !popups.length) return null;

  const answer = (id: string) => {
    markDone("case", userId, id);
    setPopups((cur) => cur.filter((p) => p._id !== id));
  };

  const openCase = (id: string) => {
    answer(id);
    router.push(opsHref(`/cases/${id}`));
  };

  const shown = popups.slice(0, 3);
  const more = popups.length - shown.length;
  // On document.body: the dashboard canvas is scaled, and a fixed box inside it would move with it.
  return createPortal(
    <div className="fixed right-4 top-[76px] z-[200] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2" role="alert" aria-live="assertive">
      {shown.map((c) => {
        const critical = c.priority === "CRITICAL";
        return (
          <div
            key={c._id}
            className={`overflow-hidden rounded-[8px] border bg-white shadow-[0_10px_30px_rgba(15,23,42,0.25)] ${critical ? "border-red-300" : "border-emerald-300"}`}
          >
            <div className={`flex items-center justify-between px-3 py-1.5 text-white ${critical ? "bg-red-600" : "bg-emerald-700"}`}>
              <span className="flex items-center gap-1.5 text-[11px] font-bold">
                <BriefcaseBusiness size={13} className="animate-pulse" />
                {critical ? "CRITICAL — new case for you" : "New case for you"}
              </span>
              <button type="button" onClick={() => answer(c._id)} className="opacity-80 hover:opacity-100" aria-label="OK">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-1 px-3 py-2 text-[11px] text-[#182238]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#172762]">{c.caseId}</span>
                <span className="text-[10px] font-semibold text-slate-500">{c.priority}</span>
              </div>
              <div>
                <span className="font-semibold">{c.requesterName ?? "Family"}</span>
                {c.deceasedName ? <span className="text-slate-600"> · for {c.deceasedName}</span> : null}
              </div>
              <div className="flex items-center gap-1 text-slate-600">
                <MapPin size={11} /> {[c.area, c.city].filter(Boolean).join(", ") || "—"}
                {c.requestNo ? ` · ${c.requestNo}` : ""}
              </div>
              <div className="text-[10px] text-slate-500">
                Given to you{c.assignedBy ? ` by ${c.assignedBy}` : ""} at{" "}
                {new Date(c.assignedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openCase(c._id)}
                  className={`h-[30px] flex-1 rounded-[5px] text-[11px] font-bold text-white ${critical ? "bg-red-600 hover:bg-red-700" : "bg-emerald-700 hover:bg-emerald-800"}`}
                >
                  Open case
                </button>
                <button
                  type="button"
                  onClick={() => answer(c._id)}
                  className="h-[30px] rounded-[5px] border border-slate-300 px-3 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        );
      })}
      {more > 0 ? (
        <button
          type="button"
          onClick={() => router.push(opsPage("cases", role as OpsRole))}
          className="rounded-[6px] bg-white px-3 py-1.5 text-[10.5px] font-semibold text-emerald-800 shadow"
        >
          +{more} more new cases — open Cases
        </button>
      ) : null}
    </div>,
    document.body
  );
}
