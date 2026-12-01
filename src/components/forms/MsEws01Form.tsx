"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Printer, RotateCcw, Save } from "lucide-react";

type Priority = "Normal" | "High" | "Emergency";

type MsEws01Data = {
  requestId: string;
  receivedAt: string;
  requesterName: string;
  requesterMobile: string;
  relationship: string;
  beneficiaryCategory: string;
  serviceRequested: string;
  pickupArea: string;
  sourceChannel: string;
  priority: Priority | "";
  assignedCentre: string;
  assignedOwner: string;
  consentStatus: string;
  deceasedInfo: string;
  callbackVerify: string;
  otherInstructions: string;
  recordedByName: string;
  recordedByDateTime: string;
};

const STORAGE_KEY = "sewa-setu:form:ms-ews-01";

const initialData: MsEws01Data = {
  requestId: "",
  receivedAt: "",
  requesterName: "",
  requesterMobile: "",
  relationship: "",
  beneficiaryCategory: "आर्थिक रूप से कमजोर परिवार / EWS family",
  serviceRequested: "",
  pickupArea: "",
  sourceChannel: "",
  priority: "",
  assignedCentre: "",
  assignedOwner: "",
  consentStatus: "",
  deceasedInfo: "",
  callbackVerify: "",
  otherInstructions: "",
  recordedByName: "",
  recordedByDateTime: "",
};

const inputLine =
  "w-full border-b border-[#98a6bb] bg-transparent px-1.5 py-0.5 text-[14px] text-[#0b1528] outline-none transition-colors placeholder:text-[#7c8aa0] focus:border-[#0a3678]";

const cellInput =
  "w-full rounded-[4px] bg-transparent px-2 py-1 text-[14px] text-[#0b1528] outline-none transition-colors placeholder:text-[#8d99ab] focus:bg-[#f4f7fc] focus:ring-1 focus:ring-[#93afd8]";

function NamoGangeLogo() {
  return (
    <div className="flex items-center justify-center px-2 py-1">
      <Image
        src="/images/namo-gange-logo.jpg"
        alt="Namo Gange - A Journey to Healthy World"
        width={250}
        height={102}
        className="h-[78px] w-auto object-contain"
        priority
      />
    </div>
  );
}

export default function MsEws01Form() {
  const [form, setForm] = useState<MsEws01Data>(initialData);
  const [savedNotice, setSavedNotice] = useState<string>("");

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MsEws01Data>;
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

  const update = <K extends keyof MsEws01Data>(key: K, value: MsEws01Data[K]) => {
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
          <span className="rounded-[5px] bg-[#0a3678] px-2.5 py-1 text-[12px] font-bold tracking-wide text-white">
            MS-EWS-01
          </span>
          <span className="text-[14px] font-semibold text-[#1e2d4a]">
            EWS Family Sewa Request and Registration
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
            className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#9db4d8] bg-white px-3 py-1.5 text-[13.5px] font-semibold text-[#0a3678] transition-colors hover:bg-[#f1f5fc]"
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
            className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0a3678] px-3.5 py-1.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0d4496]"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* A4 Document Sheet */}
      <article className="mx-auto flex min-h-[1120px] max-w-[900px] flex-col justify-between bg-white px-8 py-7 shadow-[0_8px_30px_rgba(15,35,75,0.12)] sm:px-11 sm:py-9 print:min-h-0 print:max-w-none print:px-6 print:py-4 print:shadow-none">
        <div>
          {/* Top Letterhead Header */}
          <header className="flex flex-col items-stretch sm:flex-row">
            <div className="hidden w-[26px] shrink-0 bg-[#0d4c92] sm:block" aria-hidden />
            <div className="flex shrink-0 items-center justify-center bg-white px-4 py-1 sm:w-[245px]">
              <NamoGangeLogo />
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

          {/* Form Title & Moksha Sewa Logo */}
          <section className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <h1 className="text-[22px] font-bold leading-snug text-[#0b1528] sm:text-[25px]">
                आर्थिक रूप से कमजोर परिवार का सेवा अनुरोध
              </h1>
              <p className="mt-0.5 text-[15px] font-bold text-[#0b1528]">
                EWS Family Sewa Request and Registration
              </p>
              <p className="mt-1 text-[11.5px] font-semibold tracking-wide text-[#243b61]">
                MS-EWS-01 • REV 2.0 • AD-008 REQUEST INBOX / AD-009 REQUEST FORM
              </p>
              <p className="mt-2 text-[13.5px] leading-snug text-[#4d5b73]">
                यह पंजीकरण है। इससे सेवा मंज़ूर नहीं होती और न ही शव लेने या दाह-संस्कार की अनुमति मिलती है।
              </p>
              <p className="text-[12.5px] leading-snug text-[#4d5b73]">
                Intake only. This does not approve service or authorise custody or cremation.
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

          {/* Request ID & Received at */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <label className="flex items-end gap-2 text-[13.5px] font-bold text-[#0b1528]">
              <span className="shrink-0">प्राप्ति तारीख व समय / Received at</span>
              <input
                type="text"
                value={form.receivedAt}
                onChange={(e) => update("receivedAt", e.target.value)}
                placeholder="DD/MM/YYYY HH:MM"
                className={inputLine}
              />
            </label>
          </div>

          {/* Section 1: Request Form */}
          <section className="mt-5">
            <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
              अनुरोध विवरण (Request form)
            </h2>
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <tbody>
                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">सूचना देने वाला और मोबाइल</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Requester / Mobile</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.2fr_1fr]">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Name:</span>
                        <input
                          type="text"
                          value={form.requesterName}
                          onChange={(e) => update("requesterName", e.target.value)}
                          placeholder="Full name"
                          className={cellInput}
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Mobile:</span>
                        <input
                          type="tel"
                          value={form.requesterMobile}
                          onChange={(e) => update("requesterMobile", e.target.value)}
                          placeholder="10-digit mobile"
                          className={cellInput}
                        />
                      </label>
                    </div>
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">मृतक से संबंध या सूचना देने वाले की भूमिका</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Relationship / role of requester</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.relationship}
                      onChange={(e) => update("relationship", e.target.value)}
                      placeholder="e.g. Family representative / neighbour / social worker"
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">लाभार्थी श्रेणी</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Beneficiary category</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.beneficiaryCategory}
                      onChange={(e) => update("beneficiaryCategory", e.target.value)}
                      className={`${cellInput} font-medium`}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">माँगी गई निःशुल्क सेवा</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Service requested</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.serviceRequested}
                      onChange={(e) => update("serviceRequested", e.target.value)}
                      placeholder="e.g. Free cremation support / body transport"
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">शव का वर्तमान स्थान या क्षेत्र</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Pickup area</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.pickupArea}
                      onChange={(e) => update("pickupArea", e.target.value)}
                      placeholder="Current location / area"
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">सूचना का माध्यम</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Source (CRM channel, not referring institution)</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.sourceChannel}
                      onChange={(e) => update("sourceChannel", e.target.value)}
                      placeholder="e.g. Helpline / WhatsApp / Website / Volunteer app / Email"
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">प्राथमिकता</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Priority</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="flex flex-wrap items-center gap-5">
                      {(
                        [
                          ["Normal", "सामान्य / Normal"],
                          ["High", "उच्च / High"],
                          ["Emergency", "आपात / Emergency"],
                        ] as const
                      ).map(([val, label]) => {
                        const checked = form.priority === val;
                        return (
                          <label key={val} className="inline-flex cursor-pointer items-center gap-2 text-[14px] text-[#0b1528]">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => update("priority", checked ? "" : val)}
                              className="h-[15px] w-[15px] rounded-[2px] border border-[#5a677d] accent-[#0a3678]"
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
                    <p className="text-[13.5px] font-bold text-[#0b1528]">निर्धारित केंद्र और प्रभारी</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Assigned centre / Owner</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Centre:</span>
                        <input
                          type="text"
                          value={form.assignedCentre}
                          onChange={(e) => update("assignedCentre", e.target.value)}
                          placeholder="e.g. Ghaziabad"
                          className={cellInput}
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Owner:</span>
                        <input
                          type="text"
                          value={form.assignedOwner}
                          onChange={(e) => update("assignedOwner", e.target.value)}
                          placeholder="Assigned staff / Unassigned"
                          className={cellInput}
                        />
                      </label>
                    </div>
                  </td>
                </tr>

                <tr>
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">सहमति की वर्तमान स्थिति</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Consent (status only; not cremation consent)</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.consentStatus}
                      onChange={(e) => update("consentStatus", e.target.value)}
                      placeholder="e.g. Pending confirmation / Intake consent recorded"
                      className={cellInput}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Section 2: Initial Notes / Instructions */}
          <section className="mt-5">
            <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
              प्रारंभिक जानकारी (AD-009 Notes / instructions)
            </h2>
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <tbody>
                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">मृतक का नाम और स्थान, यदि ज्ञात हो</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Deceased’s name and current location, if known</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.deceasedInfo}
                      onChange={(e) => update("deceasedInfo", e.target.value)}
                      placeholder="Enter name and current location"
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">प्रतिनिधि की भूमिका या संपर्क की पुष्टि</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Representation or callback details to verify</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.callbackVerify}
                      onChange={(e) => update("callbackVerify", e.target.value)}
                      placeholder="Enter representation or callback details"
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr>
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">अन्य निर्देश या अगली कार्रवाई</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Other instructions / next action</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.otherInstructions}
                      onChange={(e) => update("otherInstructions", e.target.value)}
                      placeholder="Enter instructions or next action"
                      className={cellInput}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="mt-1.5 text-[12px] text-[#4d5b73]">
              दाह-संस्कार की सहमति और प्रतिनिधि की पहचान MS-EWS-02 में जाँचें। / Record actual family consent and identity checks in MS-EWS-02.
            </p>
          </section>

          {/* Section 3: Recorded by */}
          <section className="mt-4 rounded-[2px] border border-[#cfd6e0] px-4 py-3">
            <h2 className="text-[14px] font-bold text-[#0b1528]">दर्ज करने वाला / Recorded by</h2>
            <div className="mt-2.5 flex flex-col gap-3">
              <label className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[230px_1fr]">
                <span className="text-[12.5px] text-[#4d5b73]">नाम व हस्ताक्षर / Name and sign</span>
                <input
                  type="text"
                  value={form.recordedByName}
                  onChange={(e) => update("recordedByName", e.target.value)}
                  className={inputLine}
                />
              </label>
              <label className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[230px_1fr]">
                <span className="text-[12.5px] text-[#4d5b73]">तारीख और समय / Date and time</span>
                <input
                  type="text"
                  value={form.recordedByDateTime}
                  onChange={(e) => update("recordedByDateTime", e.target.value)}
                  className={inputLine}
                />
              </label>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-8 pt-4 text-[11px] font-medium tracking-wide text-[#5a677d]">
          MS-EWS-01 / MOKSHA SEWA / SEWA SETU
        </footer>
      </article>
    </div>
  );
}
