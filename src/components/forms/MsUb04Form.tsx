"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Printer, RotateCcw, Save } from "lucide-react";

type BeneficiaryCategory = "Unclaimed body" | "EWS family";

type CheckRow = {
  status: string;
  evidenceRef: string;
};

type MsUb04Data = {
  caseId: string;
  requestId: string;
  beneficiaryCategory: BeneficiaryCategory | "";
  // Delivery evidence
  deceasedRefBodyTag: string;
  crematoriumLocationTime: string;
  crematoriumReceiptRef: string;
  freeAssistanceAshes: string;
  deathRegAuthorityRef: string;
  authorityDispatchProof: string;
  // Completion checklist
  consentClearance: CheckRow;
  deliveryEvidence: CheckRow;
  handoverRecord: CheckRow;
  expenseReview: CheckRow;
  closureApproval: CheckRow;
  decisionFollowUp: CheckRow;
  // Signatures
  preparedByName: string;
  preparedByDateTime: string;
  closureReviewerName: string;
  closureReviewerDateTime: string;
};

const STORAGE_KEY = "sewa-setu:form:ms-ub-04";

const emptyCheck = (): CheckRow => ({ status: "", evidenceRef: "" });

const initialData: MsUb04Data = {
  caseId: "",
  requestId: "",
  beneficiaryCategory: "",
  deceasedRefBodyTag: "",
  crematoriumLocationTime: "",
  crematoriumReceiptRef: "",
  freeAssistanceAshes: "",
  deathRegAuthorityRef: "",
  authorityDispatchProof: "",
  consentClearance: emptyCheck(),
  deliveryEvidence: emptyCheck(),
  handoverRecord: emptyCheck(),
  expenseReview: emptyCheck(),
  closureApproval: emptyCheck(),
  decisionFollowUp: emptyCheck(),
  preparedByName: "",
  preparedByDateTime: "",
  closureReviewerName: "",
  closureReviewerDateTime: "",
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

export default function MsUb04Form() {
  const [form, setForm] = useState<MsUb04Data>(initialData);
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MsUb04Data>;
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

  const update = <K extends keyof MsUb04Data>(key: K, value: MsUb04Data[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (savedNotice) setSavedNotice("");
  };

  type CheckKey =
    | "consentClearance"
    | "deliveryEvidence"
    | "handoverRecord"
    | "expenseReview"
    | "closureApproval"
    | "decisionFollowUp";

  const updateCheck = (key: CheckKey, field: keyof CheckRow, value: string) => {
    setForm((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }));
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

  const checkRows: Array<{ key: CheckKey; hi: string; en: string }> = [
    {
      key: "consentClearance",
      hi: "सहमति या प्राधिकारी की अनुमति",
      en: "Signed consent or written authority clearance, as applicable",
    },
    {
      key: "deliveryEvidence",
      hi: "सेवा पूर्णता प्रमाण",
      en: "Delivery evidence",
    },
    {
      key: "handoverRecord",
      hi: "सुपुर्दगी रिकॉर्ड, जहाँ लागू हो",
      en: "Handover, where applicable",
    },
    {
      key: "expenseReview",
      hi: "व्यय समीक्षा, यदि हो",
      en: "Expense review (AD-026 claim / invoice ref.)",
    },
    {
      key: "closureApproval",
      hi: "समापन अनुमोदन",
      en: "Closure approval",
    },
    {
      key: "decisionFollowUp",
      hi: "निर्णय और अगली कार्रवाई",
      en: "Decision / follow-up or hold reason",
    },
  ];

  return (
    <div className="min-h-screen bg-[#e9eef5] px-3 py-6 text-[#111b2e] print:bg-white print:p-0">
      {/* Utility toolbar (hidden in print) */}
      <div className="mx-auto mb-4 flex max-w-[900px] flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#cfd8e6] bg-white px-4 py-2.5 shadow-sm print:hidden">
        <div className="flex items-center gap-2.5">
          <span className="rounded-[5px] bg-[#0d4c92] px-2.5 py-1 text-[12px] font-bold tracking-wide text-white">
            MS-UB-04
          </span>
          <span className="text-[14px] font-semibold text-[#1e2d4a]">
            Cremation Completion and Case Closure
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
                दाह-संस्कार पूर्णता और केस समापन
              </h1>
              <p className="mt-0.5 text-[15px] font-bold text-[#0b1528]">
                Cremation Completion and Case Closure
              </p>
              <p className="mt-1 text-[11.5px] font-semibold tracking-wide text-[#243b61]">
                MS-UB-04 • REV 2.0 • SHARED FORM • AD-012 COMPLETION &amp; FOLLOW-UP / AD-026 EXPENSE CLAIMS
              </p>
              <p className="mt-2 text-[13.5px] leading-snug text-[#4d5b73]">
                लागू प्रमाण सत्यापित होने पर ही अधिकृत समीक्षक केस बंद करें। यह फ़ॉर्म मृत्यु प्रमाणपत्र नहीं है।
              </p>
              <p className="text-[12.5px] leading-snug text-[#4d5b73]">
                Only an authorised reviewer may close the case after verifying applicable evidence. This is not a death certificate.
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

          {/* Section 1: Delivery evidence */}
          <section className="mt-4">
            <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
              सेवा पूर्णता प्रमाण (Delivery evidence)
            </h2>
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <tbody>
                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">मृतक का नाम या आधिकारिक संदर्भ और बॉडी टैग</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Deceased’s name or official case reference and body tag, as applicable</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.deceasedRefBodyTag}
                      onChange={(e) => update("deceasedRefBodyTag", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">श्मशान, जगह और दाह-संस्कार का समय</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Crematorium, location and date/time of cremation</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.crematoriumLocationTime}
                      onChange={(e) => update("crematoriumLocationTime", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">श्मशान रसीद या रजिस्टर संदर्भ</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Crematorium receipt or register reference</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.crematoriumReceiptRef}
                      onChange={(e) => update("crematoriumReceiptRef", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">दी गई निःशुल्क सेवा और अस्थियों पर कार्रवाई</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Free assistance delivered and ashes handling, if applicable</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.freeAssistanceAshes}
                      onChange={(e) => update("freeAssistanceAshes", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">मृत्यु पंजीकरण कार्यालय या संदर्भ</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Death registration authority or reference, if applicable</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.deathRegAuthorityRef}
                      onChange={(e) => update("deathRegAuthorityRef", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr>
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">प्राधिकारी को सूचना और प्रेषण प्रमाण</p>
                    <p className="text-[11.5px] text-[#4d5b73]">MS-UB-05 / official email thread or dispatch proof, where applicable</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.authorityDispatchProof}
                      onChange={(e) => update("authorityDispatchProof", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Section 2: Completion checklist */}
          <section className="mt-5">
            <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
              केस समापन जाँच (Completion checklist)
            </h2>
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <thead>
                <tr className="border-b border-[#cfd6e0] bg-[#eef2f7] text-left text-[13px] font-bold text-[#0b1528]">
                  <th scope="col" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2">जाँच / Check</th>
                  <th scope="col" className="w-[17%] border-r border-[#cfd6e0] px-3 py-2">स्थिति / Status</th>
                  <th scope="col" className="px-3 py-2">प्रमाण या संदर्भ / Evidence or ref.</th>
                </tr>
              </thead>
              <tbody>
                {checkRows.map((row, idx) => (
                  <tr key={row.key} className={idx < checkRows.length - 1 ? "border-b border-[#cfd6e0]" : ""}>
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">{row.hi}</p>
                      <p className="text-[11.5px] text-[#4d5b73]">{row.en}</p>
                    </th>
                    <td className="border-r border-[#cfd6e0] px-1.5 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form[row.key].status}
                        onChange={(e) => updateCheck(row.key, "status", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                    <td className="px-1.5 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form[row.key].evidenceRef}
                        onChange={(e) => updateCheck(row.key, "evidenceRef", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1.5 text-[11.5px] leading-snug text-[#4d5b73]">
              लावारिस केस में स्वीकृत लिखित विकल्प न हो तो MS-UB-05 रखें। ईमेल AD-022 में लिंक करें। अनिवार्य प्रमाण लंबित हो तो केस खुला रखें। / For unclaimed cases retain MS-UB-05 unless a written alternative is accepted. Link any official email in AD-022. Keep the case open if mandatory evidence or required dispatch proof is pending.
            </p>
          </section>

          {/* Section 3: Signatures */}
          <section className="mt-4 grid grid-cols-1 border border-[#cfd6e0] sm:grid-cols-2">
            <div className="border-b border-[#cfd6e0] px-4 py-3 sm:border-b-0 sm:border-r">
              <h2 className="text-[13.5px] font-bold text-[#0b1528]">रिपोर्ट तैयारकर्ता / Prepared by</h2>
              <div className="mt-2.5 flex flex-col gap-2.5">
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">नाम व हस्ताक्षर / Name and sign</span>
                  <input
                    type="text"
                    value={form.preparedByName}
                    onChange={(e) => update("preparedByName", e.target.value)}
                    className={inputLine}
                  />
                </label>
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">तारीख और समय / Date and time</span>
                  <input
                    type="text"
                    value={form.preparedByDateTime}
                    onChange={(e) => update("preparedByDateTime", e.target.value)}
                    className={inputLine}
                  />
                </label>
              </div>
            </div>
            <div className="px-4 py-3">
              <h2 className="text-[13.5px] font-bold text-[#0b1528]">समापन समीक्षक / Closure reviewer</h2>
              <div className="mt-2.5 flex flex-col gap-2.5">
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">नाम व हस्ताक्षर / Name and sign</span>
                  <input
                    type="text"
                    value={form.closureReviewerName}
                    onChange={(e) => update("closureReviewerName", e.target.value)}
                    className={inputLine}
                  />
                </label>
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">तारीख और समय / Date and time</span>
                  <input
                    type="text"
                    value={form.closureReviewerDateTime}
                    onChange={(e) => update("closureReviewerDateTime", e.target.value)}
                    className={inputLine}
                  />
                </label>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-6 pt-3 text-[11px] font-medium tracking-wide text-[#5a677d]">
          MS-UB-04 / MOKSHA SEWA / SEWA SETU
        </footer>
      </article>
    </div>
  );
}
