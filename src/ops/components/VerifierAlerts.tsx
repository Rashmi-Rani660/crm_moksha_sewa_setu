"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AlertTriangle, BellRing, MapPin, X } from "lucide-react";
import { opsPage, type OpsRole } from "@/ops/opsRoutes";
import { useOpsMe } from "@/ops/lib/useOpsMe";
import { verifyApi, type VerifyRow } from "@/ops/lib/verifyApi";
import { markDone, readDone, useAlarmBell } from "./alertBell";

/** How often the CRM asks for new requests while a verifier is signed in. */
const POLL_MS = 5000;
/** A popup whose request someone else took says so for this long, then goes. */
const TAKEN_MS = 5000;

type Popup = { row: VerifyRow; takenBy?: string; takenAt?: number };

function desktopAlert(row: VerifyRow) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const n = new Notification(`New request ${row.requestNo}${row.priority === "CRITICAL" ? " — CRITICAL" : ""}`, {
      body: `${row.requesterName ?? "Family"}${row.deceasedName ? ` · for ${row.deceasedName}` : ""} · ${row.city ?? ""}`,
      tag: `request-${row._id}`,
    });
    n.onclick = () => window.focus();
  } catch {
    /* notifications not available */
  }
}

/**
 * New-request alerts: the moment a request arrives, a popup on every CRM page (with a sound, the tab
 * title and — when allowed — a desktop notification), for request verifiers and for a Super Admin.
 * A verifier's "Pick up" makes it theirs and opens it on the Verification Desk; a Super Admin only follows
 * it ("View request"). When a verifier takes it, the popup says who and closes.
 */
export default function VerifierAlerts({ role }: { role: string }) {
  const me = useOpsMe();
  const router = useRouter();
  const isVerifier = Boolean(me?.isVerifier);
  // A Super Admin is alerted too, to follow the queue; only verifiers pick requests up.
  const watching = !isVerifier && me?.accessLevel === "SUPER_ADMIN";
  const active = (isVerifier || watching) && (role === "admin" || role === "super-admin");
  const [verifierCount, setVerifierCount] = useState<number | undefined>(undefined);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [canAsk, setCanAsk] = useState(() => typeof Notification !== "undefined" && Notification.permission === "default");
  const seen = useRef<Set<string>>(new Set());
  const userId = me?.crmUserId ?? "";
  const baseTitle = useRef<string>("");

  const poll = useCallback(async () => {
    let inbox;
    try {
      inbox = await verifyApi.inbox();
    } catch {
      return;
    }
    setVerifierCount(inbox.verifiers);
    const waiting = new Map(inbox.unpicked.map((r) => [r._id, r]));
    const pickedBy = new Map(inbox.recentPickups.map((p) => [p._id, p.verifierName]));
    const done = readDone("request", userId);
    const fresh = inbox.unpicked.filter((r) => !seen.current.has(r._id) && !done.has(r._id));
    fresh.forEach((r) => seen.current.add(r._id));
    if (fresh.length) fresh.forEach(desktopAlert);
    setPopups((current) => {
      const now = Date.now();
      const next: Popup[] = [];
      for (const p of current) {
        const still = waiting.get(p.row._id);
        if (still) next.push({ row: still });
        else if (p.takenAt) {
          if (now - p.takenAt < TAKEN_MS) next.push(p);
        } else next.push({ ...p, takenBy: pickedBy.get(p.row._id) ?? "another verifier", takenAt: now });
      }
      for (const r of fresh) if (!next.some((p) => p.row._id === r._id)) next.push({ row: r });
      return next;
    });
  }, [userId]);

  useEffect(() => {
    if (!active) return;
    void (async () => {
      await poll();
    })();
    const t = window.setInterval(() => void poll(), POLL_MS);
    return () => window.clearInterval(t);
  }, [active, poll]);

  const open = popups.filter((p) => !p.takenAt);

  // Rings the staff app's alert bell on loop while any popup waits for an answer (OK / Pick up / View).
  useAlarmBell(active && open.length > 0);

  // Tab title shows the waiting count.
  useEffect(() => {
    if (!active) return;
    if (!baseTitle.current) baseTitle.current = document.title.replace(/^\(\d+\) New request · /, "");
    document.title = open.length ? `(${open.length}) New request · ${baseTitle.current}` : baseTitle.current;
  }, [active, open.length]);

  if (!active || !popups.length) return null;

  const pickUp = async (row: VerifyRow) => {
    setBusyId(row._id);
    setError("");
    try {
      await verifyApi.pickup(row._id);
      markDone("request", userId, row._id);
      setPopups((cur) => cur.filter((p) => p.row._id !== row._id));
      router.push(`${opsPage("verification", role as OpsRole)}?open=${row._id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not pick it up");
      void poll();
    } finally {
      setBusyId(null);
    }
  };

  const viewRequest = (id: string) => {
    markDone("request", userId, id);
    setPopups((cur) => cur.filter((p) => p.row._id !== id));
    router.push(`${opsPage("requests", role as OpsRole)}?open=${id}`);
  };

  const later = (id: string) => {
    markDone("request", userId, id);
    setPopups((cur) => cur.filter((p) => p.row._id !== id));
  };

  const shown = popups.slice(0, 3);
  const more = popups.length - shown.length;
  // On document.body: the dashboard canvas is scaled, and a fixed box inside it would move with it.
  return createPortal(
    <div className="fixed right-4 top-[76px] z-[200] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2" role="alert" aria-live="assertive">
      {shown.map(({ row, takenBy, takenAt }) => {
        const critical = row.priority === "CRITICAL";
        return (
          <div
            key={row._id}
            className={`overflow-hidden rounded-[8px] border bg-white shadow-[0_10px_30px_rgba(15,23,42,0.25)] ${critical ? "border-red-300" : "border-[#c7d2fe]"}`}
          >
            <div className={`flex items-center justify-between px-3 py-1.5 text-white ${takenAt ? "bg-slate-500" : critical ? "bg-red-600" : "bg-[#293681]"}`}>
              <span className="flex items-center gap-1.5 text-[11px] font-bold">
                <BellRing size={13} className={takenAt ? "" : "animate-pulse"} />
                {takenAt ? "Picked up" : critical ? "CRITICAL — new request" : "New request"}
                {!takenAt && watching ? <span className="font-medium opacity-80"> · waiting for a verifier</span> : null}
              </span>
              {!takenAt ? (
                <button type="button" onClick={() => later(row._id)} className="opacity-80 hover:opacity-100" aria-label="Later">
                  <X size={14} />
                </button>
              ) : null}
            </div>
            <div className="space-y-1 px-3 py-2 text-[11px] text-[#182238]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#172762]">{row.requestNo}</span>
                <span className="text-[10px] text-slate-500">{new Date(row.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span>
              </div>
              <div>
                <span className="font-semibold">{row.requesterName}</span>
                {row.deceasedName ? <span className="text-slate-600"> · for {row.deceasedName}</span> : null}
              </div>
              <div className="flex items-center gap-1 text-slate-600">
                <MapPin size={11} /> {[row.area, row.city].filter(Boolean).join(", ") || "—"} · {row.source}
              </div>
              {row.duplicateNote ? (
                <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                  <AlertTriangle size={11} /> Possible duplicate
                </div>
              ) : null}
              {takenAt ? (
                <div className="pt-1 text-[10.5px] font-semibold text-slate-600">{takenBy} picked this request up.</div>
              ) : watching ? (
                <div className="space-y-1 pt-1">
                  {verifierCount === 0 ? (
                    <div className="text-[10px] font-semibold text-red-700">No request verifier yet: add one from Staff → Add Staff.</div>
                  ) : null}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => viewRequest(row._id)}
                      className={`h-[30px] flex-1 rounded-[5px] text-[11px] font-bold text-white ${critical ? "bg-red-600 hover:bg-red-700" : "bg-[#293681] hover:bg-[#1f2a66]"}`}
                    >
                      View request
                    </button>
                    <button type="button" onClick={() => later(row._id)} className="h-[30px] rounded-[5px] border border-slate-300 px-3 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">
                      OK
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyId === row._id}
                    onClick={() => void pickUp(row)}
                    className={`h-[30px] flex-1 rounded-[5px] text-[11px] font-bold text-white disabled:opacity-60 ${critical ? "bg-red-600 hover:bg-red-700" : "bg-[#293681] hover:bg-[#1f2a66]"}`}
                  >
                    {busyId === row._id ? "Picking up…" : "Pick up"}
                  </button>
                  <button type="button" onClick={() => later(row._id)} className="h-[30px] rounded-[5px] border border-slate-300 px-3 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">
                    Later
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
      {more > 0 ? (
        <button
          type="button"
          onClick={() => router.push(opsPage(watching ? "requests" : "verification", role as OpsRole))}
          className="rounded-[6px] bg-white px-3 py-1.5 text-[10.5px] font-semibold text-[#293681] shadow"
        >
          +{more} more waiting — {watching ? "open Sewa Requests" : "open the Verification Desk"}
        </button>
      ) : null}
      {canAsk ? (
        <button
          type="button"
          onClick={() => void Notification.requestPermission().then((p) => setCanAsk(p === "default"))}
          className="rounded-[6px] bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-600 shadow hover:text-[#293681]"
        >
          Also alert me when the CRM tab is in the background
        </button>
      ) : null}
      {error ? <div className="rounded-[6px] bg-red-50 px-3 py-1.5 text-[10.5px] text-red-700 shadow">{error}</div> : null}
    </div>,
    document.body
  );
}
