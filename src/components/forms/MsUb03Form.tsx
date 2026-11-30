"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Printer, RotateCcw, Save } from "lucide-react";

type BeneficiaryCategory = "Unclaimed body" | "EWS family";
type MokshaRole = "Took custody" | "Support only";

type MsUb03Data = {
  caseId: string;
  requestId: string;
  beneficiaryCategory: BeneficiaryCategory | "";
  // Assignment and fleet
  team: string;
  owner: string;
  appAckStatus: string;
  appAckTime: string;
  vehicleId: string;
  driver: string;
  dispatchDateTime: string;
  arriveDateTime: string;
  tripDestinationContact: string;
  // Record handover
  mokshaRole: MokshaRole | "";
  authorityConsentRef: string;
  handoverIdentityMatch: string;
  handoverLocationTime: string;
  releasingReceivingParties: string;
  discrepancyAction: string;
  // Signatures
  handingOverName: string;
  handingOverDateTime: string;
  receiverName: string;
  receiverDateTime: string;
};

const STORAGE_KEY = "sewa-setu:form:ms-ub-03";

const initialData: MsUb03Data = {
  caseId: "",
  requestId: "",
  beneficiaryCategory: "",
  team: "",
  owner: "",
  appAckStatus: "",
  appAckTime: "",
  vehicleId: "",
  driver: "",
  dispatchDateTime: "",
  arriveDateTime: "",
  tripDestinationContact: "",
  mokshaRole: "",
  authorityConsentRef: "",
  handoverIdentityMatch: "",
  handoverLocationTime: "",
  releasingReceivingParties: "",
  discrepancyAction: "",
  handingOverName: "",
  handingOverDateTime: "",
  receiverName: "",
  receiverDateTime: "",
};

const inputLine =
  "w-full border-b border-[#98a6bb] bg-transparent px-1.5 py-0.5 text-[13.5px] text-[#0b1528] outline-none transition-colors placeholder:text-[#7c8aa0] focus:border-[#0d4c92]";

const cellInput =
  "w-full rounded-[4px] bg-transparent px-2 py-1 text-[13.5px] text-[#0b1528] outline-none transition-colors placeholder:text-[#8d99ab] focus:bg-[#f4f7fc] focus:ring-1 focus:ring-[#93afd8]";

function LetterheadHeader() {
  return (
    <header className="flex flex-col items-stretch sm:flex-row">
      <div className="hidden w-[26px] shrink-0 bg-[#0d4c92] sm:block" aria-hidden />
      <div className="flex shrink-0 items-center justify-center bg-white px-4 py-1 sm:w-[245px]">
        <Image
          src="/images/namo-gange-logo.jpg"
          alt="Namo Gange - A Journey to Healthy World"
          width={250}
          height={102}
          className="h-[78px] w-auto object-contain"
          priority
        />
      </div>
      <div className="flex flex-1 flex-col justify-between bg-[#0d4c92] px-5 py-2.5 text-white sm:flex-row sm:items-center">
        <div className="flex flex-col items-center justify-center sm:flex-1 sm:pr-5">
          <p className="border-b border-white/80 px-2 pb-1 text-center text-[13.5px] font-medium tracking-tight">
            info@namogange.org | www.namogange.org
          </p>
          <p className="pt-1 text-center text-[11px] font-medium tracking-wide text-white/95">
            GSTIN - 09AACTN1335P1Z7
          </p>
        </div>
        <div className="mt-2 border-t border-white/60 pt-2 text-[10.8px] leading-[1.35] text-white sm:mt-0 sm:w-[230px] sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <p>Head Office:</p>
          <p>Namo Gange Trust</p>
          <p>12/51, Site-II, Loni Road Industrial Area,</p>
          <p>Mohan Nagar, Ghaziabad 201007, Uttar</p>
          <p>Pradesh, India</p>
        </div>
      </div>
    </header>
  );
}

export default function MsUb03Form() {
  const [form, setForm] = useState<MsUb03Data>(initialData);
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MsUb03Data>;
        queueMicrotask(() => {
          if (active) setForm({ ...initialData, ...parsed });
        });
      }
    } catch {
      // ignore storage errors
    }
    return () => {
      active = false;
    };
  }, []);

  const update = <K extends keyof MsUb03Data>(key: K, value: MsUb03Data[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (savedNotice) setSavedNotice("");
  };

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
      setSavedNotice("Draft saved locally");
      window.setTimeout(() => setSavedNotice(""), 2500);
    } catch {
      setSavedNotice("Could not save draft");
    }
  };

  const handleReset = () => {
    setForm(initialData);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setSavedNotice("Form cleared");
    window.setTimeout(() => setSavedNotice(""), 2000);
  };

  return (
    <div className="min-h-screen bg-[#e9eef5] px-3 py-6 text-[#111b2e] print:bg-white print:p-0">
      {/* Utility toolbar (hidden in print) */}
      <div className="mx-auto mb-4 flex max-w-[900px] flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#cfd8e6] bg-white px-4 py-2.5 shadow-sm print:hidden">
        <div className="flex items-center gap-2.5">
          <span className="rounded-[5px] bg-[#0d4c92] px-2.5 py-1 text-[12px] font-bold tracking-wide text-white">
            MS-UB-03
          </span>
          <span className="text-[14px] font-semibold text-[#1e2d4a]">
            Body Handover and Transport Record
          </span>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#e3f5e8] px-2.5 py-0.5 text-[12px] font-semibold text-[#186832]">
              <Check className="h-3.5 w-3.5" />
              {savedNotice}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#9db4d8] bg-white px-3 py-1.5 text-[13.5px] font-semibold text-[#0d4c92] transition-colors hover:bg-[#f1f5fc]"
          >
            <Save className="h-4 w-4" />
            Save Draft
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#d6dce6] bg-white px-3 py-1.5 text-[13.5px] font-semibold text-[#47546b] transition-colors hover:bg-[#f7f8fa]"
          >
            <RotateCcw className="h-4 w-4" />
            Clear
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0d4c92] px-3.5 py-1.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0a3c75]"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* A4 Document Sheet */}
      <article className="mx-auto flex min-h-[1120px] max-w-[900px] flex-col justify-between bg-white px-8 py-7 shadow-[0_8px_30px_rgba(15,35,75,0.12)] sm:px-11 sm:py-9 print:min-h-0 print:max-w-none print:px-6 print:py-4 print:shadow-none">
        <div>
          <LetterheadHeader />

          {/* Form Title & Moksha Sewa Logo */}
          <section className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <h1 className="text-[22px] font-bold leading-snug text-[#0b1528] sm:text-[25px]">
                शव सुपुर्दगी और परिवहन रिकॉर्ड
              </h1>
              <p className="mt-0.5 text-[15px] font-bold text-[#0b1528]">
                Body Handover and Transport Record
              </p>
              <p className="mt-1 text-[11.5px] font-semibold tracking-wide text-[#243b61]">
                MS-UB-03 • REV 2.0 • SHARED FORM • AD-011 ASSIGNMENT / AD-018 FLEET &amp; DISPATCH
              </p>
              <p className="mt-2 text-[13.5px] leading-snug text-[#4d5b73]">
                वास्तविक सुपुर्दगी दर्ज करें। यह फ़ॉर्म दाह-संस्कार की सहमति या सरकारी अनुमति नहीं है।
              </p>
              <p className="text-[12.5px] leading-snug text-[#4d5b73]">
                Record actual handover. This form is not cremation consent or authority clearance.
              </p>
            </div>
            <div className="flex shrink-0 items-center justify-center sm:pt-1">
              <Image
                src="/images/moksha-sewa-logo-light.png"
                alt="Moksha Sewa"
                width={165}
                height={120}
                className="h-[96px] w-auto object-contain"
                priority
              />
            </div>
          </section>

          {/* Case ID, Request ID & Beneficiary category */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex items-end gap-2 text-[13.5px] font-bold text-[#0b1528]">
              <span className="shrink-0">Case ID / केस</span>
              <input
                type="text"
                value={form.caseId}
                onChange={(e) => update("caseId", e.target.value)}
                placeholder="e.g. MS-26-1101"
                className={inputLine}
              />
            </label>
            <label className="flex items-end gap-2 text-[13.5px] font-bold text-[#0b1528]">
              <span className="shrink-0">Request ID / अनुरोध</span>
              <input
                type="text"
                value={form.requestId}
                onChange={(e) => update("requestId", e.target.value)}
                placeholder="e.g. REQ-26-1102"
                className={inputLine}
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-[13.5px] text-[#0b1528]">
            <span className="font-bold">लाभार्थी श्रेणी / Beneficiary category</span>
            {(
              [
                ["Unclaimed body", "लावारिस शव / Unclaimed body"],
                ["EWS family", "आर्थिक रूप से कमजोर परिवार / EWS family"],
              ] as const
            ).map(([val, label]) => {
              const checked = form.beneficiaryCategory === val;
              return (
                <label key={val} className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => update("beneficiaryCategory", checked ? "" : val)}
                    className="h-[15px] w-[15px] rounded-[2px] border border-[#5a677d] accent-[#0d4c92]"
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>

          {/* Section 1: Assignment and fleet */}
          <section className="mt-4">
            <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
              टीम और वाहन (Assignment and fleet)
            </h2>
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <tbody>
                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">टीम और केस प्रभारी</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Team / Owner</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Team:</span>
                        <input
                          type="text"
                          value={form.team}
                          onChange={(e) => update("team", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Owner:</span>
                        <input
                          type="text"
                          value={form.owner}
                          onChange={(e) => update("owner", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                    </div>
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">ऐप स्वीकृति और उसका समय</p>
                    <p className="text-[11.5px] text-[#4d5b73]">App acknowledgement / Time</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Status:</span>
                        <input
                          type="text"
                          value={form.appAckStatus}
                          onChange={(e) => update("appAckStatus", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Time:</span>
                        <input
                          type="text"
                          value={form.appAckTime}
                          onChange={(e) => update("appAckTime", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                    </div>
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">वाहन और चालक</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Vehicle ID / Driver</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Vehicle ID:</span>
                        <input
                          type="text"
                          value={form.vehicleId}
                          onChange={(e) => update("vehicleId", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Driver:</span>
                        <input
                          type="text"
                          value={form.driver}
                          onChange={(e) => update("driver", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                    </div>
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">प्रस्थान और पहुँचने का समय</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Dispatch / Arrive (date and time)</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Dispatch:</span>
                        <input
                          type="text"
                          value={form.dispatchDateTime}
                          onChange={(e) => update("dispatchDateTime", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Arrive:</span>
                        <input
                          type="text"
                          value={form.arriveDateTime}
                          onChange={(e) => update("arriveDateTime", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                    </div>
                  </td>
                </tr>

                <tr>
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">ट्रिप संदर्भ, गंतव्य और प्राप्तकर्ता</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Trip ref., destination and receiving contact</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.tripDestinationContact}
                      onChange={(e) => update("tripDestinationContact", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Section 2: Record handover */}
          <section className="mt-5">
            <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
              सुपुर्दगी प्रमाण (Record handover)
            </h2>
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <tbody>
                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">Moksha Sewa की भूमिका</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Role recorded at handover</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="flex flex-wrap items-center gap-5">
                      {(
                        [
                          ["Took custody", "शव प्राप्त किया / Took custody"],
                          ["Support only", "केवल सहायता / Support only"],
                        ] as const
                      ).map(([val, label]) => {
                        const checked = form.mokshaRole === val;
                        return (
                          <label key={val} className="inline-flex cursor-pointer items-center gap-2 text-[14px] text-[#0b1528]">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => update("mokshaRole", checked ? "" : val)}
                              className="h-[15px] w-[15px] rounded-[2px] border border-[#5a677d] accent-[#0d4c92]"
                            />
                            <span>{label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">लिखित अनुमति या सहमति का संदर्भ</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Authority or family consent ref., as applicable</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.authorityConsentRef}
                      onChange={(e) => update("authorityConsentRef", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">सुपुर्दगी संदर्भ, पहचान या बॉडी टैग का मिलान</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Handover reference and deceased identity or body tag match</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.handoverIdentityMatch}
                      onChange={(e) => update("handoverIdentityMatch", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">सुपुर्दगी का स्थान, तारीख और समय</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Handover location, date and time</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.handoverLocationTime}
                      onChange={(e) => update("handoverLocationTime", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">सौंपने व लेने वाले का नाम व भूमिका</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Releasing and receiving parties, or custody holder if support only</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.releasingReceivingParties}
                      onChange={(e) => update("releasingReceivingParties", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr>
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">अंतर, आपत्ति और किस अधिकारी को बताया</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Discrepancy or objection, official notified and action taken</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.discrepancyAction}
                      onChange={(e) => update("discrepancyAction", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="mt-1.5 text-[11.5px] leading-snug text-[#4d5b73]">
              पहचान या टैग का मिलान न हो, नया दावा आए या रोक हो तो आगे न बढ़ें। आधिकारिक सुपुर्दगी प्रपत्र जारी हुआ हो तो संलग्न करें। / Stop on mismatch, new claim or hold. Attach the signed official handover record if issued and link it to the case.
            </p>
          </section>

          {/* Section 3: Signatures */}
          <section className="mt-4 grid grid-cols-1 border border-[#cfd6e0] sm:grid-cols-2">
            <div className="border-b border-[#cfd6e0] px-4 py-3 sm:border-b-0 sm:border-r">
              <h2 className="text-[13.5px] font-bold text-[#0b1528]">सौंपने वाला, यदि लागू हो / Person handing over</h2>
              <div className="mt-2.5 flex flex-col gap-2.5">
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">नाम व हस्ताक्षर / Name and sign:</span>
                  <input
                    type="text"
                    value={form.handingOverName}
                    onChange={(e) => update("handingOverName", e.target.value)}
                    className={inputLine}
                  />
                </label>
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">तारीख और समय / Date and time:</span>
                  <input
                    type="text"
                    value={form.handingOverDateTime}
                    onChange={(e) => update("handingOverDateTime", e.target.value)}
                    className={inputLine}
                  />
                </label>
              </div>
            </div>
            <div className="px-4 py-3">
              <h2 className="text-[13.5px] font-bold text-[#0b1528]">प्राप्तकर्ता या फील्ड प्रभारी / Receiver or field lead</h2>
              <div className="mt-2.5 flex flex-col gap-2.5">
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">नाम व हस्ताक्षर / Name and sign:</span>
                  <input
                    type="text"
                    value={form.receiverName}
                    onChange={(e) => update("receiverName", e.target.value)}
                    className={inputLine}
                  />
                </label>
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">तारीख और समय / Date and time:</span>
                  <input
                    type="text"
                    value={form.receiverDateTime}
                    onChange={(e) => update("receiverDateTime", e.target.value)}
                    className={inputLine}
                  />
                </label>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-6 pt-3 text-[11px] font-medium tracking-wide text-[#5a677d]">
          MS-UB-03 / MOKSHA SEWA / SEWA SETU
        </footer>
      </article>
    </div>
  );
}
