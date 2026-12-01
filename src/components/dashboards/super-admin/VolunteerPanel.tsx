"use client";

import { useState, type ReactNode } from "react";
import { Check, Circle, Smartphone } from "lucide-react";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, EMPTY, records, text, type CrmRecord } from "@/lib/crm/data";
import { humanize, shortDateTime } from "@/lib/format";
import { Modal } from "./FinanceRecordModal";

/**
 * SA-022 / AD-026 volunteer panel: the whole volunteer record and every action the backend allows
 * for their state — onboarding steps (screen → consent → induction → ID check → activate), the
 * volunteer-app account, availability, training, case assignments and service hours.
 * Activation, deactivation and assignments reach the volunteer app through the CRM → CMS bridge.
 */

const ink = "text-[#0b0c36]";
const btn = "inline-flex h-[34px] items-center justify-center whitespace-nowrap rounded-[6px] px-[12px] text-[14.5px] font-semibold disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${btn} bg-[linear-gradient(90deg,#086eed_0%,#093cdd_100%)] text-white`;
const outline = `${btn} border border-[#c9d2e0] bg-white ${ink} hover:bg-[#f3f6fc]`;
const danger = `${btn} border border-[#f1c4c4] bg-white text-[#b42318] hover:bg-[#fff4f4]`;
const field = `h-[36px] w-full rounded-[6px] border border-[#c9d2e0] bg-white px-[10px] text-[15px] outline-none focus:border-[#5b7fe0] ${ink}`;
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
const ID_TYPES = ["AADHAAR", "PAN", "VOTER_ID", "DRIVING_LICENCE", "PASSPORT", "OTHER"] as const;

const date = (v: unknown) => (text(v, "") ? shortDateTime(text(v, "")) : EMPTY);
const today = () => new Date().toISOString().slice(0, 10);

function Label({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[14px] text-[#4a5468]">
      {label}
      {children}
    </label>
  );
}

function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-4 rounded-[8px] border border-[#dce4ee] p-3">
      <div className="mb-2 flex items-center gap-2">
        <h3 className={`flex-1 text-[16px] font-semibold ${ink}`}>{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-3 border-b border-[#eef2f7] py-[6px]">
          <dt className="shrink-0 text-[14px] text-[#4a5468]">{k}</dt>
          <dd className={`break-words text-right text-[14.5px] font-medium ${ink}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

type Form = null | "reject" | "deactivate" | "archive" | "restore" | "details" | "assign" | "hours" | { complete: string } | { cancel: string };

export default function VolunteerPanel({ id, show, onClose, onChanged }: { id: string; show: (m: string) => void; onClose: () => void; onChanged: () => void }) {
  const { can } = useCrmAccess();
  const vol = useCrmQuery<CrmRecord>(`/volunteers/${id}`);
  const assignments = useCrmQuery<CrmRecord[]>(`/volunteers/${id}/assignments`);
  const hours = useCrmQuery<CrmRecord[]>(`/volunteers/${id}/hours`);
  const [form, setForm] = useState<Form>(null);
  const [v, setV] = useState<Record<string, string>>({});
  const cases = useCrmQuery<CrmRecord[]>(form === "assign" || form === "hours" ? "/cases?active=true&limit=100" : null);
  const centres = useCrmQuery<CrmRecord[]>(form === "details" ? "/geography/centres?status=ACTIVE&limit=100" : null);
  const mutation = useCrmMutation(show);
  const set = (k: string) => (e: { target: { value: string } }) => setV((cur) => ({ ...cur, [k]: e.target.value }));
  const d = vol.data;
  const version = Number(d?.version ?? 0);
  const status = text(d?.status, "");
  const ob = (d?.onboarding ?? {}) as CrmRecord;
  const idProof = d?.idProof as CrmRecord | null | undefined;
  const canEdit = can("volunteers.edit");
  const canApprove = can("volunteers.approve");
  const canAssign = can("volunteers.assign");
  const canArchive = can("volunteers.archive");

  const reload = () => {
    vol.reload();
    assignments.reload();
    hours.reload();
    onChanged();
  };
  const run = async (path: string, body: CrmRecord | undefined, ok: string, method: "POST" | "PATCH" = "POST") => {
    const res = await mutation.run<CrmRecord>(path, { method, ...(body ? { body } : {}) }, ok);
    if (res !== undefined) {
      setForm(null);
      setV({});
      reload();
    }
  };
  const step = (path: string, ok: string) => run(`/volunteers/${id}/${path}`, { version }, ok);
  const open = (f: Form, initial: Record<string, string> = {}) => {
    setForm(f);
    setV(initial);
  };

  if (!d) {
    return (
      <Modal title="Volunteer" onClose={onClose} wide>
        <p className="py-6 text-center text-[15px] text-[#4a5468]">{vol.error ?? "Loading…"}</p>
      </Modal>
    );
  }

  /* ------------------------------ onboarding steps ------------------------------ */
  const steps: { label: string; done: boolean; at?: unknown; action?: ReactNode }[] = [
    { label: "Applied", done: true, at: d.createdAt },
    {
      label: "Screening",
      done: status !== "APPLIED" && status !== "REJECTED",
      action: status === "APPLIED" && <button type="button" className={primary} disabled={!canEdit || mutation.busy} onClick={() => step("screen", "Screening started.")}>Start screening</button>,
    },
    {
      label: "Consent",
      done: ob.consentGiven === true,
      at: ob.consentAt,
      action: ob.consentGiven !== true && ["APPLIED", "SCREENING", "INACTIVE"].includes(status) && <button type="button" className={outline} disabled={!canEdit || mutation.busy} onClick={() => step("consent", "Consent recorded.")}>Record consent</button>,
    },
    {
      label: "Induction",
      done: ob.inductionDone === true,
      at: ob.inductionAt,
      action: ob.inductionDone !== true && status === "SCREENING" && <button type="button" className={outline} disabled={!canEdit || mutation.busy} onClick={() => step("induction", "Induction recorded.")}>Mark induction done</button>,
    },
    {
      label: "ID verified",
      done: idProof?.verified === true,
      at: idProof?.verifiedAt,
      action:
        !idProof ? <button type="button" className={outline} disabled={!canEdit} onClick={() => open("details", { centreId: text(at(d, "centre.id"), ""), idType: "AADHAAR" })}>Add ID proof</button>
        : idProof.verified !== true && <button type="button" className={outline} disabled={!canApprove || mutation.busy} onClick={() => step("verify-id", "ID proof verified.")} title="Must be done by someone other than the person who registered the volunteer">Verify ID</button>,
    },
    {
      label: "Active",
      done: status === "ACTIVE",
      at: ob.activatedAt,
      action: (status === "SCREENING" || status === "INACTIVE") && <button type="button" className={primary} disabled={!canApprove || mutation.busy} onClick={() => step("activate", "Volunteer activated. App access is being turned on.")}>Activate</button>,
    },
  ];

  const app = (d.app ?? {}) as CrmRecord;
  const assignRows = records(assignments.data);
  const hourRows = records(hours.data);
  const caseRows = records(cases.data);
  const centreRows = records(centres.data);

  /* ---------------------------------- forms ---------------------------------- */
  const reasonBox = (label = "Reason (at least 5 characters)") => (
    <Label label={label}>
      <textarea className={`${field} h-[72px] py-2`} value={v.reason ?? ""} onChange={set("reason")} />
    </Label>
  );
  const reasonOk = (v.reason ?? "").trim().length >= 5;
  let formNode: ReactNode = null;
  if (form) {
    let title = "";
    let fields: ReactNode = null;
    let ready = false;
    let go: () => void = () => undefined;
    if (form === "reject" || form === "deactivate" || form === "archive" || form === "restore") {
      title = { reject: "Reject this application", deactivate: "Deactivate (app access is turned off)", archive: "Archive this volunteer", restore: "Restore this volunteer" }[form];
      fields = reasonBox();
      ready = reasonOk;
      go = () => run(`/volunteers/${id}/${form}`, { version, reason: v.reason.trim() }, { reject: "Application rejected.", deactivate: "Volunteer deactivated.", archive: "Volunteer archived.", restore: "Volunteer restored." }[form]);
    } else if (form === "details") {
      title = "Centre and ID proof";
      fields = (
        <>
          <Label label="Service centre">
            <select className={field} value={v.centreId ?? ""} onChange={set("centreId")}>
              <option value="">Keep current</option>
              {centreRows.map((c) => <option key={text(c.id)} value={text(c.id)}>{`${text(c.code, "")} · ${text(c.name)}`}</option>)}
            </select>
          </Label>
          <div />
          <Label label="ID proof type">
            <select className={field} value={v.idType ?? "AADHAAR"} onChange={set("idType")}>
              {ID_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
            </select>
          </Label>
          <Label label="ID number (leave empty to keep current)"><input className={field} value={v.idNumber ?? ""} onChange={set("idNumber")} /></Label>
        </>
      );
      ready = !!v.centreId || (v.idNumber ?? "").trim().length >= 4;
      go = () => run(`/volunteers/${id}`, { version, ...(v.centreId ? { centreId: v.centreId } : {}), ...((v.idNumber ?? "").trim().length >= 4 ? { idProof: { type: v.idType ?? "AADHAAR", number: v.idNumber.trim() } } : {}) }, "Volunteer updated.", "PATCH");
    } else if (form === "assign") {
      title = "Assign to a case (sent to the volunteer app)";
      fields = (
        <>
          <Label label="Case">
            <select className={field} value={v.caseId ?? ""} onChange={set("caseId")}>
              <option value="">{cases.loading ? "Loading cases…" : "Choose an active case"}</option>
              {caseRows.map((c) => <option key={text(c.id)} value={text(c.id)}>{`${text(c.caseNo)} · ${humanize(text(c.stage, ""))}${text(at(c, "beneficiary.area"), "") ? ` · ${text(at(c, "beneficiary.area"))}` : ""}`}</option>)}
            </select>
          </Label>
          <Label label="Role">
            <input className={field} list="vol-roles" value={v.role ?? ""} onChange={set("role")} placeholder="e.g. Primary coordinator, Support, Driver" />
            <datalist id="vol-roles">
              {["Primary coordinator", "Support", "Driver", "Ritual support", "Family support"].map((r) => <option key={r} value={r} />)}
            </datalist>
          </Label>
        </>
      );
      ready = !!v.caseId && (v.role ?? "").trim().length >= 2;
      go = () => run(`/volunteers/${id}/assignments`, { caseId: v.caseId, role: v.role.trim() }, "Assigned. The volunteer gets it in the app.");
    } else if (form === "hours") {
      title = "Record service hours";
      fields = (
        <>
          <Label label="Date"><input type="date" max={today()} className={field} value={v.date ?? today()} onChange={set("date")} /></Label>
          <Label label="Hours"><input type="number" min={0.25} max={24} step={0.25} className={field} value={v.hours ?? ""} onChange={set("hours")} /></Label>
          <Label label="Activity"><input className={field} value={v.activity ?? ""} onChange={set("activity")} placeholder="e.g. Cremation ground support" /></Label>
          <Label label="Case (optional)">
            <select className={field} value={v.caseId ?? ""} onChange={set("caseId")}>
              <option value="">No case</option>
              {caseRows.map((c) => <option key={text(c.id)} value={text(c.id)}>{text(c.caseNo)}</option>)}
            </select>
          </Label>
        </>
      );
      const h = Number(v.hours);
      ready = h >= 0.25 && h <= 24 && (v.activity ?? "").trim().length >= 2;
      go = () => run(`/volunteers/${id}/hours`, { date: new Date(`${v.date ?? today()}T12:00:00`).toISOString(), hours: h, activity: v.activity.trim(), ...(v.caseId ? { caseId: v.caseId } : {}) }, "Hours recorded.");
    } else if ("complete" in form) {
      title = "Complete the assignment";
      fields = (
        <>
          <Label label="Rating (optional)">
            <select className={field} value={v.rating ?? ""} onChange={set("rating")}>
              <option value="">No rating</option>
              {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{`${r} / 5`}</option>)}
            </select>
          </Label>
          <Label label="Comment (optional)"><input className={field} value={v.comment ?? ""} onChange={set("comment")} /></Label>
        </>
      );
      ready = true;
      go = () => run(`/volunteers/${id}/assignments/${form.complete}/complete`, { ...(v.rating ? { rating: Number(v.rating) } : {}), ...(v.comment?.trim() ? { comment: v.comment.trim() } : {}) }, "Assignment completed.");
    } else if ("cancel" in form) {
      title = "Cancel the assignment (withdrawn in the app)";
      fields = reasonBox();
      ready = reasonOk;
      go = () => run(`/volunteers/${id}/assignments/${form.cancel}/cancel`, { reason: v.reason.trim() }, "Assignment cancelled.");
    }
    formNode = (
      <div className="mt-4 rounded-[8px] border border-[#c9d2e0] bg-[#f7f9fd] p-4">
        <h3 className={`mb-3 text-[16px] font-semibold ${ink}`}>{title}</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{fields}</div>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className={outline} onClick={() => setForm(null)}>Cancel</button>
          <button type="button" className={primary} disabled={!ready || mutation.busy} onClick={go}>{mutation.busy ? "Saving…" : "Save"}</button>
        </div>
      </div>
    );
  }

  /* ---------------------------------- view ---------------------------------- */
  return (
    <Modal title={`${text(d.name)} · ${text(d.volunteerNo)}`} sub={`${humanize(status)} · ${humanize(text(d.availability, ""))}${d.fromWebsite ? " · registered on the website" : ""}`} onClose={onClose} wide>
      {/* onboarding */}
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-6">
        {steps.map((s, i) => (
          <li key={s.label} className={`flex flex-col gap-1 rounded-[8px] border p-2 ${s.done ? "border-[#b7e3c6] bg-[#f1fbf4]" : "border-[#dce4ee] bg-white"}`}>
            <span className={`flex items-center gap-1 text-[14px] font-semibold ${ink}`}>
              {s.done ? <Check className="h-4 w-4 text-[#16803c]" /> : <Circle className="h-4 w-4 text-[#9aa4b8]" />}
              {i + 1}. {s.label}
            </span>
            <span className="text-[12.5px] text-[#4a5468]">{s.done ? (text(s.at, "") ? date(s.at) : "Done") : "Pending"}</span>
            {s.action || null}
          </li>
        ))}
      </ol>
      {status === "REJECTED" && <p className="mt-2 text-[14px] text-[#b42318]">Rejected: {text(ob.rejectionReason)}</p>}

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        {(status === "APPLIED" || status === "SCREENING") && <button type="button" className={danger} disabled={!canApprove} onClick={() => open("reject")}>Reject</button>}
        {status === "ACTIVE" && <button type="button" className={danger} disabled={!canEdit} onClick={() => open("deactivate")}>Deactivate</button>}
        {status !== "ARCHIVED" && <button type="button" className={outline} disabled={!canArchive} onClick={() => open("archive")}>Archive</button>}
        {(status === "ARCHIVED" || status === "REJECTED") && <button type="button" className={outline} disabled={!canArchive} onClick={() => open("restore")}>Restore</button>}
        <button type="button" className={outline} disabled={!canEdit || status === "ARCHIVED"} onClick={() => open("details", { centreId: "", idType: text(idProof?.type, "AADHAAR") })}>Centre / ID proof</button>
      </div>

      {formNode}

      <Section
        title="Volunteer app account"
        right={<button type="button" className={outline} disabled={!canEdit || mutation.busy} onClick={() => run(`/volunteers/${id}/app-sync`, undefined, "App account updated.")}><Smartphone className="mr-1 h-4 w-4" />Sync to app now</button>}
      >
        <Rows
          rows={[
            ["App account", app.linked ? "Linked" : status === "ACTIVE" ? "Being created" : "Created on activation"],
            ["App sign-in", status === "ACTIVE" ? "Allowed" : "Blocked until activated"],
            ["Up to date", app.inSync ? "Yes" : app.error ? "No — see the problem below" : "Updating…"],
            ["Last update", date(app.syncedAt)],
            ["Activation message sent", date(app.activationNoticeAt)],
            ...(app.error ? ([["Problem", <span key="e" className="text-[#b42318]">{text(app.error)}</span>]] as [string, ReactNode][]) : []),
          ]}
        />
      </Section>

      <Section title="Profile">
        <Rows
          rows={[
            ["Mobile", text(d.mobile)],
            ["Email", text(d.email)],
            ["Area", text(d.area)],
            ["Centre", text(at(d, "centre.name"), "Not assigned")],
            ["Skills", Array.isArray(d.skills) && d.skills.length ? (d.skills as string[]).join(", ") : EMPTY],
            ["Languages", Array.isArray(d.languages) && d.languages.length ? (d.languages as string[]).join(", ") : EMPTY],
            ["Preferred role", text(d.preferredRole)],
            ["Own vehicle", d.ownVehicle ? "Yes" : "No"],
            ["ID proof", idProof ? `${humanize(text(idProof.type, ""))} ···${text(idProof.last4, "")} · ${idProof.verified ? "Verified" : "Not verified"}` : "Not submitted"],
            ["Emergency contact", at(d, "emergencyContact.name") ? `${text(at(d, "emergencyContact.name"))} (${text(at(d, "emergencyContact.relation"), "")}) ${text(at(d, "emergencyContact.mobile"), "")}` : EMPTY],
            ["Total hours", text(d.totalHours, "0")],
            ["Assignments", text(d.totalAssignments, "0")],
            ["Rating", d.rating ? `${text(d.rating)} / 5` : EMPTY],
            ["Notes", text(d.notes)],
          ]}
        />
      </Section>

      {status === "ACTIVE" && (
        <Section title="Availability & training">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Label label="Availability">
              <select className={field} disabled={!canEdit || mutation.busy} value={text(d.availability, "AVAILABLE")} onChange={(e) => run(`/volunteers/${id}/availability`, { version, availability: e.target.value }, "Availability updated.")}>
                {["AVAILABLE", "BUSY", "UNAVAILABLE"].map((a) => <option key={a} value={a}>{humanize(a)}</option>)}
              </select>
            </Label>
            <Label label="Training">
              <select className={field} disabled={!canEdit || mutation.busy} value={text(d.trainingStatus, "NOT_STARTED")} onChange={(e) => run(`/volunteers/${id}/training`, { version, trainingStatus: e.target.value }, "Training status updated.")}>
                {["NOT_STARTED", "IN_PROGRESS", "COMPLETED"].map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
              </select>
            </Label>
            <Label label="Emergency on-call">
              <select className={field} disabled={!canEdit || mutation.busy} value={d.emergencyOnCall ? "yes" : "no"} onChange={(e) => run(`/volunteers/${id}/availability`, { version, availability: text(d.availability, "AVAILABLE"), emergencyOnCall: e.target.value === "yes" }, "On-call updated.")}>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </Label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {DAYS.map((day) => {
              const days = Array.isArray(d.availableDays) ? (d.availableDays as string[]) : [];
              const on = days.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={!canEdit || mutation.busy}
                  onClick={() => run(`/volunteers/${id}/availability`, { version, availability: text(d.availability, "AVAILABLE"), availableDays: on ? days.filter((x) => x !== day) : [...days, day] }, "Available days updated.")}
                  className={`${on ? primary : outline} !h-[30px] !px-[10px] !text-[13.5px]`}
                >
                  {day.charAt(0) + day.slice(1).toLowerCase()}
                </button>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Case assignments" right={<button type="button" className={primary} disabled={!canAssign || status !== "ACTIVE" || d.availability === "UNAVAILABLE"} title={status !== "ACTIVE" ? "Activate the volunteer first" : undefined} onClick={() => open("assign")}>Assign to case</button>}>
        {assignRows.length === 0 ? (
          <p className="text-[14.5px] text-[#4a5468]">No assignments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[14px]">
              <thead>
                <tr className="bg-[#e2e9f4] text-left">{["Case", "Role", "Assigned", "Status", "In the app", ""].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {assignRows.map((a) => {
                  const answer = text(at(a, "response.answer"), "");
                  return (
                    <tr key={text(a.id)} className="border-b border-[#eef2f7] align-top">
                      <td className="px-2 py-1.5">{text(a.caseNo)}</td>
                      <td className="px-2 py-1.5">{text(a.role)}</td>
                      <td className="px-2 py-1.5">{date(a.assignedAt)}</td>
                      <td className="px-2 py-1.5">{humanize(text(a.status, ""))}{a.cancelReason ? <span className="block text-[12.5px] text-[#4a5468]">{text(a.cancelReason)}</span> : null}</td>
                      <td className="px-2 py-1.5">
                        {a.appError ? <span className="text-[#b42318]">{text(a.appError)}</span> : a.inApp ? (answer ? `${humanize(answer)} · ${date(at(a, "response.at"))}` : "Sent · awaiting answer") : a.status === "ASSIGNED" ? "Sending…" : EMPTY}
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        {a.status === "ASSIGNED" && (
                          <span className="inline-flex gap-1">
                            <button type="button" className={`${outline} !h-[28px] !text-[13px]`} disabled={!canAssign} onClick={() => open({ complete: text(a.id) })}>Complete</button>
                            <button type="button" className={`${danger} !h-[28px] !text-[13px]`} disabled={!canAssign} onClick={() => open({ cancel: text(a.id) })}>Cancel</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title={`Service hours · ${text(d.totalHours, "0")} h`} right={<button type="button" className={outline} disabled={!canEdit || (status !== "ACTIVE" && status !== "INACTIVE")} onClick={() => open("hours", { date: today() })}>Record hours</button>}>
        {hourRows.length === 0 ? (
          <p className="text-[14.5px] text-[#4a5468]">No hours recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[#eef2f7]">
            {hourRows.slice(0, 20).map((h) => (
              <li key={text(h.id)} className="flex justify-between gap-3 py-1.5 text-[14px]">
                <span>{text(h.activity)}</span>
                <span className="text-[#4a5468]">{`${text(h.hours)} h · ${date(h.date)}`}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Modal>
  );
}

/** "Register volunteer": the CRM intake form (a website sign-up arrives here on its own). */
export function VolunteerCreateModal({ show, onClose, onCreated }: { show: (m: string) => void; onClose: () => void; onCreated: (id: string) => void }) {
  const centres = useCrmQuery<CrmRecord[]>("/geography/centres?status=ACTIVE&limit=100");
  const mutation = useCrmMutation(show);
  const [v, setV] = useState<Record<string, string>>({ idType: "AADHAAR" });
  const set = (k: string) => (e: { target: { value: string } }) => setV((cur) => ({ ...cur, [k]: e.target.value }));
  const mobileOk = /^[6-9]\d{9}$/.test(v.mobile ?? "");
  const ready = (v.name ?? "").trim().length >= 2 && mobileOk;
  const save = async () => {
    const res = await mutation.run<CrmRecord>(
      "/volunteers",
      {
        body: {
          name: v.name.trim(),
          mobile: v.mobile,
          ...(v.email?.trim() ? { email: v.email.trim() } : {}),
          ...(v.pincode?.trim() ? { pincode: v.pincode.trim() } : {}),
          ...(v.area?.trim() ? { area: v.area.trim() } : {}),
          ...(v.centreId ? { centreId: v.centreId } : {}),
          ...((v.idNumber ?? "").trim().length >= 4 ? { idProof: { type: v.idType, number: v.idNumber.trim() } } : {}),
          ...(v.skills?.trim() ? { skills: v.skills.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20) } : {}),
          ...(v.ecName?.trim() && /^[6-9]\d{9}$/.test(v.ecMobile ?? "") ? { emergencyContact: { name: v.ecName.trim(), mobile: v.ecMobile, ...(v.ecRelation?.trim() ? { relation: v.ecRelation.trim() } : {}) } } : {}),
        },
      },
      "Volunteer registered. Continue the onboarding steps."
    );
    if (res?.id) onCreated(text(res.id));
  };
  return (
    <Modal title="Register a volunteer" sub="A website sign-up arrives in this list on its own. Onboarding (screening, consent, induction, ID check) follows." onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Label label="Full name *"><input className={field} value={v.name ?? ""} onChange={set("name")} /></Label>
        <Label label="Mobile (10 digits) *"><input className={field} inputMode="numeric" maxLength={10} value={v.mobile ?? ""} onChange={(e) => setV((c) => ({ ...c, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) }))} /></Label>
        <Label label="Email"><input type="email" className={field} value={v.email ?? ""} onChange={set("email")} /></Label>
        <Label label="PIN code"><input className={field} inputMode="numeric" maxLength={6} value={v.pincode ?? ""} onChange={(e) => setV((c) => ({ ...c, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) }))} /></Label>
        <Label label="Area / locality"><input className={field} value={v.area ?? ""} onChange={set("area")} /></Label>
        <Label label="Service centre">
          <select className={field} value={v.centreId ?? ""} onChange={set("centreId")}>
            <option value="">Decide from the PIN code</option>
            {records(centres.data).map((c) => <option key={text(c.id)} value={text(c.id)}>{`${text(c.code, "")} · ${text(c.name)}`}</option>)}
          </select>
        </Label>
        <Label label="ID proof type">
          <select className={field} value={v.idType} onChange={set("idType")}>
            {ID_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
          </select>
        </Label>
        <Label label="ID number"><input className={field} value={v.idNumber ?? ""} onChange={set("idNumber")} /></Label>
        <Label label="Skills (comma separated)"><input className={field} value={v.skills ?? ""} onChange={set("skills")} placeholder="Driving, First aid" /></Label>
        <div />
        <Label label="Emergency contact name"><input className={field} value={v.ecName ?? ""} onChange={set("ecName")} /></Label>
        <Label label="Emergency contact mobile"><input className={field} inputMode="numeric" maxLength={10} value={v.ecMobile ?? ""} onChange={(e) => setV((c) => ({ ...c, ecMobile: e.target.value.replace(/\D/g, "").slice(0, 10) }))} /></Label>
        <Label label="Relation"><input className={field} value={v.ecRelation ?? ""} onChange={set("ecRelation")} /></Label>
      </div>
      {v.mobile && !mobileOk && <p className="mt-2 text-[14px] text-[#b42318]">Enter a valid 10-digit mobile number.</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={outline} onClick={onClose}>Cancel</button>
        <button type="button" className={primary} disabled={!ready || mutation.busy} onClick={save}>{mutation.busy ? "Saving…" : "Register"}</button>
      </div>
    </Modal>
  );
}
