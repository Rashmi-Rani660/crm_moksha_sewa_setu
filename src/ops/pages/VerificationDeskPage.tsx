"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, CheckCircle2, Phone, RefreshCw, RotateCcw, X, XCircle } from "lucide-react";
import typography from "@/ops/PagesTypography.module.css";
import { opsHref } from "@/ops/opsRoutes";
import { useSearchParams } from "@/ops/opsNavigation";
import { useOpsMe } from "@/ops/lib/useOpsMe";
import type { CaseManager } from "@/ops/lib/managersApi";
import {
  CALL_OUTCOME_LABEL,
  REJECT_LABEL,
  verifyApi,
  type CallOutcome,
  type Checklist,
  type Priority,
  type RejectCode,
  type VerifyDetail,
  type VerifyRow,
} from "@/ops/lib/verifyApi";

type Tab = "new" | "mine" | "done";
const TABS: { key: Tab; label: string }[] = [
  { key: "new", label: "New — waiting" },
  { key: "mine", label: "My requests" },
  { key: "done", label: "Done by me" },
];

const PRIORITY_CLASS: Record<string, string> = {
  CRITICAL: "border-red-200 bg-red-50 text-red-700",
  HIGH: "border-orange-200 bg-orange-50 text-orange-700",
  NORMAL: "border-sky-200 bg-sky-50 text-sky-700",
  LOW: "border-slate-200 bg-slate-50 text-slate-600",
};

const CHECKS: { key: keyof Checklist; label: string }[] = [
  { key: "familyContacted", label: "I talked to the family on the phone" },
  { key: "deathConfirmed", label: "Death confirmed: name, place and time match the request" },
  { key: "notDuplicate", label: "Not a duplicate of another request" },
  { key: "needUnderstood", label: "I know what help the family needs" },
];

const fmt = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", hour12: true }) : "—";

function ago(iso: string): string {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} h ${min % 60} min ago` : `${Math.floor(h / 24)} d ago`;
}

const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

/**
 * Verification Desk — the request verifier's screen. New requests wait here (and pop up on every CRM page);
 * the verifier picks one up, calls the family, logs each call, then converts it into a case with its case
 * manager, or rejects it and the family is told.
 */
export default function VerificationDeskPage() {
  const me = useOpsMe();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get("open") ? "mine" : "new");
  const [rows, setRows] = useState<VerifyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(params.get("open"));
  const [notice, setNotice] = useState("");

  // State is only set once the answer is in (the effects below call this).
  const load = useCallback(async () => {
    try {
      const list = await verifyApi.list(tab);
      setRows(list);
      setError("");
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  // The "New" list follows the queue by itself (another verifier may pick a request up).
  useEffect(() => {
    if (tab !== "new") return;
    const t = window.setInterval(() => void verifyApi.list("new").then(setRows).catch(() => undefined), 10000);
    return () => window.clearInterval(t);
  }, [tab]);

  const pickUp = async (row: VerifyRow) => {
    setNotice("");
    try {
      await verifyApi.pickup(row._id);
      setLoading(true);
      setRows([]);
      setTab("mine");
      setOpenId(row._id);
    } catch (e) {
      setNotice(errText(e));
      void load();
    }
  };

  if (me && !me.isVerifier) {
    return (
      <div className={`${typography.pages} w-full bg-[#fffefb] px-[18px] py-[14px] text-[#182238]`}>
        <h1 className="text-[20px] font-semibold text-[#293681]">Verification Desk</h1>
        <p className="mt-2 text-[11px] text-slate-600">
          New requests are verified by a request verifier. A Super Admin makes one from Staff → Add Staff, System Role “Request Verifier”.
          You can follow every request on the Sewa Requests page.
        </p>
      </div>
    );
  }

  return (
    <div className={`${typography.pages} w-full min-w-0 bg-[#fffefb] px-[18px] pb-[15px] pt-[14px] text-[#182238]`}>
      <div className="flex flex-col gap-[12px] lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold leading-[25px] tracking-[-0.35px] text-[#293681]">Verification Desk</h1>
          <p className="mt-[2px] text-[10px] font-semibold leading-[16px] text-slate-500">
            Pick up a new request, call the family, then open the case with its case manager, or reject it. The family is told either way.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          className="flex h-[36px] items-center gap-[8px] self-start rounded-[5px] border border-[#E0E5EB] bg-white px-[15px] text-[10px] font-semibold text-[#172762] transition hover:bg-slate-50"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div className="mt-[14px] flex flex-wrap gap-[6px] rounded-[6px] border border-[#e1e5ec] bg-white p-[6px]">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              if (t.key !== tab) {
                setLoading(true);
                setRows([]);
              }
              setTab(t.key);
              setOpenId(null);
            }}
            className={`h-[30px] rounded-[5px] px-[14px] text-[10px] font-bold uppercase tracking-wide transition ${
              tab === t.key ? "bg-[#293681] text-white" : "bg-[#f1f4f9] text-[#3b4a7a] hover:bg-[#e6ebf5]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice ? <p className="mt-[10px] rounded-[5px] border border-amber-200 bg-amber-50 px-3 py-2 text-[10.5px] text-amber-800">{notice}</p> : null}
      {error ? <p className="mt-[10px] rounded-[5px] border border-red-200 bg-red-50 px-3 py-2 text-[10.5px] text-red-700">{error}</p> : null}

      <div className="mt-[12px] grid items-start gap-[12px] xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)]">
        <div className="overflow-hidden rounded-[6px] border border-[#e1e5ec] bg-white">
          <table className="w-full table-fixed">
            <thead>
              <tr className="h-[32px] bg-[#233D4D] text-left text-white">
                <th className="w-[36%] px-[9px] text-[8.5px] font-bold uppercase tracking-wider">Request</th>
                <th className="px-[8px] text-[8.5px] font-bold uppercase tracking-wider">Family / City</th>
                <th className="w-[26%] px-[8px] text-[8.5px] font-bold uppercase tracking-wider">{tab === "done" ? "Outcome" : tab === "mine" ? "Calls" : "Action"}</th>
              </tr>
            </thead>
            <tbody>
              {loading && !rows.length ? (
                <tr>
                  <td colSpan={3} className="px-3 py-6 text-center text-[10.5px] text-slate-500">Loading…</td>
                </tr>
              ) : !rows.length ? (
                <tr>
                  <td colSpan={3} className="px-3 py-6 text-center text-[10.5px] text-slate-500">
                    {tab === "new" ? "No request is waiting. A popup will tell you the moment one arrives." : tab === "mine" ? "You hold no request right now." : "Nothing yet."}
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr
                    key={r._id}
                    onClick={() => tab !== "new" && setOpenId(r._id)}
                    className={`border-b border-[#eef0f4] align-top ${tab !== "new" ? "cursor-pointer hover:bg-[#f7f9fd]" : ""} ${openId === r._id ? "bg-[#eef3ff]" : ""}`}
                  >
                    <td className="px-[9px] py-[8px]">
                      <div className="text-[10.5px] font-bold text-[#172762]">{r.requestNo}</div>
                      <div className="mt-[3px] flex flex-wrap items-center gap-[4px]">
                        <span className={`rounded-[3px] border px-[5px] text-[8.5px] font-bold ${PRIORITY_CLASS[r.priority] ?? PRIORITY_CLASS.NORMAL}`}>{r.priority}</span>
                        <span className="text-[9px] text-slate-500">{ago(r.createdAt)}</span>
                      </div>
                      {r.duplicateNote ? (
                        <div className="mt-[3px] flex items-center gap-1 text-[8.5px] font-semibold text-amber-700">
                          <AlertTriangle size={10} /> Possible duplicate
                        </div>
                      ) : null}
                    </td>
                    <td className="px-[8px] py-[8px] text-[10px]">
                      <div className="font-semibold">{r.requesterName}</div>
                      <div className="text-slate-500">{r.deceasedName ? `For ${r.deceasedName} · ` : ""}{r.city}</div>
                    </td>
                    <td className="px-[8px] py-[8px] text-[10px]">
                      {tab === "new" ? (
                        <button
                          type="button"
                          onClick={() => void pickUp(r)}
                          className="h-[28px] rounded-[4px] bg-[#293681] px-[12px] text-[10px] font-bold text-white hover:bg-[#1f2a66]"
                        >
                          Pick up
                        </button>
                      ) : tab === "mine" ? (
                        <div>
                          <div className="font-semibold">{r.attempts ? `${r.attempts} call${r.attempts > 1 ? "s" : ""}` : "Not called yet"}</div>
                          {r.lastOutcome ? <div className="text-slate-500">{CALL_OUTCOME_LABEL[r.lastOutcome]}</div> : null}
                          {r.nextCallAt && r.lastOutcome !== "TALKED" ? (
                            <div className={`font-semibold ${new Date(r.nextCallAt) <= new Date() ? "text-red-600" : "text-amber-700"}`}>Call back {fmt(r.nextCallAt)}</div>
                          ) : null}
                        </div>
                      ) : r.status === "CONVERTED" ? (
                        <div className="text-emerald-700">
                          <div className="font-semibold">Case opened</div>
                          {r.caseManagerName ? <div className="text-slate-500">Manager: {r.caseManagerName}</div> : null}
                        </div>
                      ) : (
                        <div className="font-semibold text-red-700">Rejected</div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div>
          {openId ? (
            <RequestPanel
              key={openId}
              id={openId}
              onChanged={(message) => {
                if (message) setNotice(message);
                void load();
              }}
              onClosed={() => setOpenId(null)}
            />
          ) : (
            <div className="rounded-[6px] border border-dashed border-[#cfd6e4] bg-white px-4 py-10 text-center text-[10.5px] text-slate-500">
              {tab === "new" ? "Press “Pick up” to take a request: it becomes yours and nobody else will call that family." : "Choose a request to see it."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RequestPanel({ id, onChanged, onClosed }: { id: string; onChanged: (message?: string) => void; onClosed: () => void }) {
  const me = useOpsMe();
  const [req, setReq] = useState<VerifyDetail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [managers, setManagers] = useState<CaseManager[]>([]);

  // Call log
  const [outcome, setOutcome] = useState<CallOutcome>("TALKED");
  const [callNote, setCallNote] = useState("");
  const [nextCallAt, setNextCallAt] = useState("");

  // Verify (the "talked to the family" tick comes from the call log)
  const [checks, setChecks] = useState<Omit<Checklist, "familyContacted">>({ deathConfirmed: false, notDuplicate: false, needUnderstood: false });
  const [note, setNote] = useState("");
  const [priority, setPriority] = useState<Priority>("NORMAL");
  const [managerId, setManagerId] = useState("");
  const primed = useRef(false);

  // Reject
  const [rejecting, setRejecting] = useState(false);
  const [rejectCode, setRejectCode] = useState<RejectCode>("FAKE");
  const [rejectReason, setRejectReason] = useState("");
  const [notifyFamily, setNotifyFamily] = useState(true);

  const load = useCallback(async () => {
    try {
      const detail = await verifyApi.get(id);
      setReq(detail);
      // Only the first load sets the priority: later reloads (after logging a call) keep the verifier's choice.
      if (!primed.current && detail.priority) setPriority(detail.priority);
      primed.current = true;
      // Start the case note from what was said on the last call with the family.
      const lastTalk = [...(detail.verification?.attempts ?? [])].reverse().find((a) => a.outcome === "TALKED" && a.note);
      if (lastTalk?.note) setNote((n) => (n.trim() ? n : lastTalk.note ?? ""));
    } catch (e) {
      setError(errText(e));
    }
  }, [id]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      await load();
      const list = await verifyApi.managers().catch(() => [] as CaseManager[]);
      if (alive) setManagers(list);
    })();
    return () => {
      alive = false;
    };
  }, [load]);

  const v = req?.verification;
  const mine = Boolean(req && me?.cmsUserId && v?.verifierId === me.cmsUserId);
  const open = req?.status === "SUBMITTED";
  const talked = Boolean(v?.attempts?.some((a) => a.outcome === "TALKED"));
  const lastAttempt = v?.attempts?.length ? v.attempts[v.attempts.length - 1] : undefined;

  // Everything still missing before the case can be opened, said in plain words.
  const missing = useMemo(() => {
    const out: string[] = [];
    if (!talked) out.push("Log a call with “Talked to the family” (step 1)");
    for (const c of CHECKS) if (c.key !== "familyContacted" && !checks[c.key as keyof typeof checks]) out.push(`Tick “${c.label}”`);
    if (note.trim().length < 5) out.push("Write what you confirmed with the family");
    if (!managerId) out.push("Choose the case manager");
    return out;
  }, [talked, checks, note, managerId]);

  const run = async (fn: () => Promise<string | undefined>) => {
    setBusy(true);
    setError("");
    try {
      const message = await fn();
      await load();
      onChanged(message);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  if (error && !req) return <p className="rounded-[6px] border border-red-200 bg-red-50 p-3 text-[10.5px] text-red-700">{error}</p>;
  if (!req) return <p className="rounded-[6px] border border-[#e1e5ec] bg-white p-4 text-[10.5px] text-slate-500">Loading…</p>;

  const phone = req.requester.phone;
  const deceasedFacts = [req.deceased.age ? `${req.deceased.age} yrs` : "", req.deceased.gender, req.deceased.dateOfDeath ? `died ${fmt(req.deceased.dateOfDeath)}` : ""]
    .filter(Boolean)
    .join(" · ");
  const working = open && mine;

  return (
    <div className="overflow-hidden rounded-[8px] border border-[#e1e5ec] bg-white text-[10.5px] shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#eef0f4] bg-[#f7f9fd] px-[14px] py-[10px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-[6px]">
            <span className="text-[13px] font-bold text-[#172762]">{req.requestNo}</span>
            {req.priority ? (
              <span className={`rounded-[3px] border px-[5px] text-[8.5px] font-bold ${PRIORITY_CLASS[req.priority] ?? PRIORITY_CLASS.NORMAL}`}>{req.priority}</span>
            ) : null}
          </div>
          <div className="mt-[2px] text-[9.5px] text-slate-500">
            {req.source} · {req.type} · received {fmt(req.createdAt)}
          </div>
        </div>
        <button type="button" onClick={onClosed} title="Close" className="rounded-[4px] p-1 text-slate-400 hover:bg-white hover:text-slate-700">
          <X size={15} />
        </button>
      </div>

      <div className="space-y-[12px] p-[14px]">
        {req.duplicateNote ? (
          <div className="flex gap-2 rounded-[5px] border border-amber-200 bg-amber-50 px-2 py-1.5 text-amber-800">
            <AlertTriangle size={13} className="mt-[1px] shrink-0" /> <span>Possible duplicate: {req.duplicateNote}</span>
          </div>
        ) : null}

        {/* The request */}
        <div className="grid gap-[8px] sm:grid-cols-2">
          <Info title="Family (caller)">
            <div className="font-semibold">
              {req.requester.name} {req.requester.relation && req.requester.relation !== "Not specified" ? <span className="font-normal text-slate-500">({req.requester.relation})</span> : null}
            </div>
            <a
              href={`tel:${phone}`}
              className="mt-[4px] inline-flex items-center gap-1 rounded-[4px] bg-[#eef1fb] px-[7px] py-[2px] font-bold text-[#293681] hover:bg-[#e1e7f8]"
            >
              <Phone size={11} /> {phone}
            </a>
            {req.requester.altPhone ? <div className="mt-[2px] text-slate-600">Alt: {req.requester.altPhone}</div> : null}
            {req.requester.email ? <div className="mt-[2px] text-slate-600">{req.requester.email}</div> : null}
          </Info>
          <Info title="Deceased">
            <div className="font-semibold">{req.deceased.name || "Not provided"}</div>
            {deceasedFacts ? <div className="text-slate-600">{deceasedFacts}</div> : null}
            {req.isUnclaimed ? <div className="font-semibold text-amber-700">Unclaimed body</div> : null}
          </Info>
          <Info title="Location">
            {req.location.address ? <div>{req.location.address}</div> : null}
            <div className="text-slate-600">{[req.location.area, req.location.city, req.location.state, req.location.pincode].filter(Boolean).join(", ") || "—"}</div>
          </Info>
          <Info title="What they asked">
            {req.assistanceTypes?.length ? <div className="font-semibold">{req.assistanceTypes.join(", ")}</div> : null}
            {req.notes ? <div className="text-slate-600">“{req.notes}”</div> : !req.assistanceTypes?.length ? <div className="text-slate-500">—</div> : null}
          </Info>
        </div>

        {/* Status of the request */}
        {!open ? (
          req.status === "CONVERTED" ? (
            <div className="flex items-start gap-2 rounded-[5px] border border-emerald-200 bg-emerald-50 px-2 py-2 text-emerald-800">
              <CheckCircle2 size={14} className="mt-[1px]" />
              <div>
                Verified {fmt(v?.verifiedAt)} by {v?.verifierName}. Case{" "}
                {req.case ? (
                  <Link href={opsHref(`/cases/${req.case._id}`)} className="font-bold underline">
                    {req.case.caseId}
                  </Link>
                ) : null}
                {v?.caseManagerName ? ` — case manager ${v.caseManagerName}` : ""}.
                {v?.note ? <div className="mt-1 text-emerald-900">Note: {v.note}</div> : null}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-[5px] border border-red-200 bg-red-50 px-2 py-2 text-red-800">
              <XCircle size={14} className="mt-[1px]" />
              <div>
                Rejected {fmt(v?.rejectedAt)} — {v?.rejectCode ? REJECT_LABEL[v.rejectCode] : ""}
                {v?.rejectReason ? <div className="mt-1">Told the family: “{v.rejectReason}”</div> : null}
                <div className="mt-1 font-semibold">{v?.familyNotified ? "The family was sent a message." : "No message reached the family."}</div>
              </div>
            </div>
          )
        ) : !mine ? (
          <div className="rounded-[5px] border border-slate-200 bg-slate-50 px-2 py-2 text-slate-700">
            {v?.verifierName ? `${v.verifierName} is verifying this request.` : "Nobody has picked this request up yet."}
          </div>
        ) : null}

        {/* Step 1: calls */}
        <Step n={1} title="Call the family" done={talked} show={working}>
          {v?.attempts?.length ? (
            <ul className="divide-y divide-[#eef0f4] rounded-[5px] border border-[#eef0f4]">
              {v.attempts.map((a, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-2 gap-y-[2px] px-[8px] py-[5px]">
                  <span className="w-[92px] shrink-0 text-slate-500">{fmt(a.at)}</span>
                  <span
                    className={`rounded-[3px] px-[5px] text-[9.5px] font-bold ${a.outcome === "TALKED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                  >
                    {CALL_OUTCOME_LABEL[a.outcome]}
                  </span>
                  {a.note ? <span className="min-w-0 flex-1 text-slate-600">{a.note}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-slate-500">No call logged yet.</div>
          )}
          {v?.nextCallAt && open && lastAttempt?.outcome !== "TALKED" ? (
            <div className="mt-[6px] font-semibold text-amber-700">Call back at {fmt(v.nextCallAt)}</div>
          ) : null}

          {working ? (
            <div className="mt-[10px] grid gap-[8px] rounded-[5px] bg-[#f7f9fd] p-[8px] sm:grid-cols-2">
              <Field label="How did the call go?">
                <select value={outcome} onChange={(e) => setOutcome(e.target.value as CallOutcome)} className={`${INPUT} w-full`}>
                  {Object.entries(CALL_OUTCOME_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              {outcome !== "TALKED" ? (
                <Field label="Call back at (optional)">
                  <input type="datetime-local" value={nextCallAt} onChange={(e) => setNextCallAt(e.target.value)} className={`${INPUT} w-full`} />
                </Field>
              ) : (
                <div />
              )}
              <Field label="What happened on the call" wide>
                <input value={callNote} onChange={(e) => setCallNote(e.target.value)} placeholder="e.g. Talked to the son, death at home, needs cremation help" className={`${INPUT} w-full`} />
              </Field>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await verifyApi.attempt(id, {
                      outcome,
                      note: callNote || undefined,
                      nextCallAt: outcome !== "TALKED" && nextCallAt ? new Date(nextCallAt).toISOString() : undefined,
                    });
                    setCallNote("");
                    setNextCallAt("");
                    return "Call logged";
                  })
                }
                className="flex h-[30px] items-center justify-center gap-1 rounded-[4px] border border-[#293681] bg-white px-3 text-[10px] font-bold text-[#293681] hover:bg-[#eef1fb] disabled:opacity-50 sm:col-span-2"
              >
                <Phone size={11} /> Log this call
              </button>
            </div>
          ) : null}
        </Step>

        {working ? (
          <>
            {/* Step 2: verify */}
            <Step n={2} title="Check the request" done={talked && Object.values(checks).every(Boolean) && note.trim().length >= 5} show>
              <div className="space-y-[6px]">
                <label className={`flex items-center gap-2 ${talked ? "text-slate-800" : "text-slate-400"}`}>
                  <input type="checkbox" checked={talked} disabled readOnly className="h-[14px] w-[14px] accent-emerald-600" />
                  I talked to the family on the phone
                  <span className="text-[9.5px] text-slate-400">{talked ? "(from your call log)" : "(log the call in step 1)"}</span>
                </label>
                {CHECKS.filter((c) => c.key !== "familyContacted").map((c) => {
                  const key = c.key as keyof typeof checks;
                  return (
                    <label key={c.key} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checks[key]}
                        onChange={(e) => setChecks({ ...checks, [key]: e.target.checked })}
                        className="h-[14px] w-[14px] accent-emerald-600"
                      />
                      {c.label}
                    </label>
                  );
                })}
              </div>
              <Field label="What you confirmed with the family (goes on the case)" className="mt-[10px]">
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={`${INPUT} h-auto w-full py-[6px]`} />
              </Field>
            </Step>

            {/* Step 3: open the case */}
            <Step n={3} title="Open the case" done={false} show>
              <div className="grid gap-[8px] sm:grid-cols-[130px_1fr]">
                <Field label="Case priority">
                  <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={`${INPUT} w-full`}>
                    {(["CRITICAL", "HIGH", "NORMAL", "LOW"] as Priority[]).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Case manager">
                  <select value={managerId} onChange={(e) => setManagerId(e.target.value)} className={`${INPUT} w-full`}>
                    <option value="">Choose the case manager…</option>
                    {managers.map((m) => (
                      <option key={m.crmUserId} value={m.cmsUserId ?? ""}>
                        {m.name} · {m.openCases} open case{m.openCases === 1 ? "" : "s"}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {!managers.length ? <p className="mt-1 text-[9.5px] text-red-700">No active case manager yet: ask a Super Admin to add one (Staff → Add Staff).</p> : null}

              {missing.length ? (
                <div className="mt-[10px] rounded-[5px] border border-amber-200 bg-amber-50 px-[10px] py-[7px] text-amber-900">
                  <div className="font-bold">Still needed before you can verify:</div>
                  <ul className="mt-[3px] list-disc space-y-[1px] pl-[16px]">
                    {missing.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <button
                type="button"
                disabled={busy || missing.length > 0}
                onClick={() =>
                  void run(async () => {
                    const r = await verifyApi.convert(id, { checklist: { ...checks, familyContacted: talked }, note: note.trim(), priority, caseManagerId: managerId });
                    return r.problems.length
                      ? `Case ${r.case.caseId} opened, but ${r.problems.join(" and ")}`
                      : `Case ${r.case.caseId} opened and given to ${r.caseManager ?? "the case manager"}`;
                  })
                }
                className="mt-[10px] flex h-[36px] w-full items-center justify-center gap-2 rounded-[5px] bg-emerald-600 text-[11px] font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                <CheckCircle2 size={14} /> {busy ? "Opening the case…" : "Verify & convert to case"}
              </button>
            </Step>

            {/* Not genuine / not mine */}
            <div className="flex flex-wrap items-center justify-between gap-[8px] border-t border-[#eef0f4] pt-[10px]">
              <span className="text-[9.5px] text-slate-500">Not genuine, or can’t take it?</span>
              <div className="flex flex-wrap gap-[6px]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await verifyApi.release(id);
                      onClosed();
                      return "Given back to the queue";
                    })
                  }
                  className="flex h-[30px] items-center gap-1 rounded-[4px] border border-slate-300 bg-white px-3 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw size={11} /> Give back to the queue
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRejecting((x) => !x)}
                  className={`flex h-[30px] items-center gap-1 rounded-[4px] border px-3 text-[10px] font-bold ${
                    rejecting ? "border-red-600 bg-red-600 text-white" : "border-red-300 bg-white text-red-700 hover:bg-red-50"
                  }`}
                >
                  <XCircle size={11} /> Reject request
                </button>
              </div>
            </div>
            {rejecting ? (
              <div className="rounded-[6px] border border-red-200 bg-red-50/40 p-[10px]">
                <div className="grid gap-[8px]">
                  <Field label="Why is it rejected?">
                    <select value={rejectCode} onChange={(e) => setRejectCode(e.target.value as RejectCode)} className={`${INPUT} w-full`}>
                      {Object.entries(REJECT_LABEL).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={rejectCode === "OTHER" ? "Reason (sent to the family)" : "Anything to add for the family (optional)"}>
                    <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className={`${INPUT} w-full`} />
                  </Field>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={notifyFamily} onChange={(e) => setNotifyFamily(e.target.checked)} className="h-[14px] w-[14px] accent-red-600" />
                    Send the family a message (WhatsApp, and e-mail if they gave one)
                  </label>
                </div>
                <button
                  type="button"
                  disabled={busy || (rejectCode === "OTHER" && rejectReason.trim().length < 5)}
                  onClick={() =>
                    void run(async () => {
                      const r = await verifyApi.reject(id, { code: rejectCode, reason: rejectReason.trim() || undefined, notifyFamily });
                      setRejecting(false);
                      return notifyFamily
                        ? r.familyNotified
                          ? "Request rejected — the family has been told"
                          : "Request rejected — the message could not be sent; please call the family"
                        : "Request rejected";
                    })
                  }
                  className="mt-[10px] flex h-[32px] w-full items-center justify-center gap-2 rounded-[4px] bg-red-600 text-[10.5px] font-bold text-white hover:bg-red-700 disabled:opacity-40"
                >
                  <XCircle size={13} /> Confirm reject
                </button>
              </div>
            ) : null}
          </>
        ) : null}

        {error ? <p className="rounded-[5px] border border-red-200 bg-red-50 px-2 py-1.5 text-red-700">{error}</p> : null}
      </div>
    </div>
  );
}

const INPUT = "h-[30px] rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] text-[#0f172a] focus:border-[#233D4D] focus:outline-none";

function Info({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[6px] border border-[#e8ebf1] bg-[#fbfcfe] px-[10px] py-[8px]">
      <div className="mb-[4px] text-[8.5px] font-bold uppercase tracking-wider text-slate-500">{title}</div>
      {children}
    </div>
  );
}

/** One numbered step of the verification; a done step shows a green tick. */
function Step({ n, title, done, show, children }: { n: number; title: string; done: boolean; show: boolean; children: React.ReactNode }) {
  return (
    <section className="rounded-[6px] border border-[#e8ebf1] p-[10px]">
      <div className="mb-[8px] flex items-center gap-[8px]">
        {show ? (
          <span
            className={`flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
              done ? "bg-emerald-600 text-white" : "bg-[#293681] text-white"
            }`}
          >
            {done ? <Check size={12} /> : n}
          </span>
        ) : null}
        <h3 className="text-[11px] font-bold text-[#172762]">{show ? title : "Calls"}</h3>
      </div>
      {children}
    </section>
  );
}

function Field({ label, wide, className = "", children }: { label: string; wide?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""} ${className}`}>
      <span className="mb-[3px] block text-[9px] font-semibold text-slate-500">{label}</span>
      {children}
    </label>
  );
}
