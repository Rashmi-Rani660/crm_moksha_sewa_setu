"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Printer, RotateCcw, Save } from "lucide-react";

type EvidenceRow = {
  received: string;
  review: string;
  reason: string;
};

type MsEws02Data = {
  requestId: string;
  caseId: string;
  // Page 1 — Identity and authority
  repNameContact: string;
  deceasedAndRelationship: string;
  photoIdMethod: string;
  idCheckedBy: string;
  authorityBasis: string;
  // Page 1 — Eligibility and applicable evidence
  ewsEvidence: EvidenceRow;
  deathRecord: EvidenceRow;
  policeClearance: EvidenceRow;
  objectionHold: EvidenceRow;
  // Page 1 — Signatures
  p1VerifiedByName: string;
  p1VerifiedByDateTime: string;
  p1ReviewerName: string;
  p1ReviewerDateTime: string;
  // Page 2 — Representative's declaration
  p2DeceasedRepNames: string;
  p2VerifiedRef: string;
  scopeArrangeCremation: boolean;
  scopeTransport: boolean;
  crematoriumLocation: string;
  knownObjection: string;
  repSignatureDateTime: string;
  witnessInterpreter: string;
  // Page 2 — Review and dispatch
  consentClearanceRefs: string;
  eligibilityDecision: string;
  dispatchStatus: string;
  holdReasonNextAction: string;
  // Page 2 — Signatures
  p2RecordedByName: string;
  p2RecordedByDateTime: string;
  p2ReviewerName: string;
  p2ReviewerDateTime: string;
};

const STORAGE_KEY = "sewa-setu:form:ms-ews-02";

const emptyEvidence = (): EvidenceRow => ({ received: "", review: "", reason: "" });

const initialData: MsEws02Data = {
  requestId: "",
  caseId: "",
  repNameContact: "",
  deceasedAndRelationship: "",
  photoIdMethod: "",
  idCheckedBy: "",
  authorityBasis: "",
  ewsEvidence: emptyEvidence(),
  deathRecord: emptyEvidence(),
  policeClearance: emptyEvidence(),
  objectionHold: emptyEvidence(),
  p1VerifiedByName: "",
  p1VerifiedByDateTime: "",
  p1ReviewerName: "",
  p1ReviewerDateTime: "",
  p2DeceasedRepNames: "",
  p2VerifiedRef: "",
  scopeArrangeCremation: false,
  scopeTransport: false,
  crematoriumLocation: "",
  knownObjection: "",
  repSignatureDateTime: "",
  witnessInterpreter: "",
  consentClearanceRefs: "",
  eligibilityDecision: "",
  dispatchStatus: "",
  holdReasonNextAction: "",
  p2RecordedByName: "",
  p2RecordedByDateTime: "",
  p2ReviewerName: "",
  p2ReviewerDateTime: "",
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

export default function MsEws02Form() {
  const [form, setForm] = useState<MsEws02Data>(initialData);
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MsEws02Data>;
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

  const update = <K extends keyof MsEws02Data>(key: K, value: MsEws02Data[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (savedNotice) setSavedNotice("");
  };

  const updateEvidence = (
    key: "ewsEvidence" | "deathRecord" | "policeClearance" | "objectionHold",
    field: keyof EvidenceRow,
    value: string,
  ) => {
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

  const evidenceRows: Array<{
    key: "ewsEvidence" | "deathRecord" | "policeClearance" | "objectionHold";
    hi: string;
    en: string;
  }> = [
    {
      key: "ewsEvidence",
      hi: "आर्थिक पात्रता का आधार या प्रमाण",
      en: "Basis or evidence under approved Trust policy",
    },
    {
      key: "deathRecord",
      hi: "मृत्यु से संबंधित रिकॉर्ड",
      en: "Death record or official reference",
    },
    {
      key: "policeClearance",
      hi: "पुलिस/प्राधिकारी की अनुमति, जहाँ लागू हो",
      en: "Police or authority clearance, where applicable",
    },
    {
      key: "objectionHold",
      hi: "आपत्ति, अधिकार विवाद या अन्य रोक",
      en: "Objection, authority dispute or other hold",
    },
  ];

  return (
    <div className="min-h-screen bg-[#e9eef5] px-3 py-6 text-[#111b2e] print:bg-white print:p-0">
      {/* Utility toolbar (hidden in print) */}
      <div className="mx-auto mb-4 flex max-w-[900px] flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#cfd8e6] bg-white px-4 py-2.5 shadow-sm print:hidden">
        <div className="flex items-center gap-2.5">
          <span className="rounded-[5px] bg-[#0d4c92] px-2.5 py-1 text-[12px] font-bold tracking-wide text-white">
            MS-EWS-02
          </span>
          <span className="text-[14px] font-semibold text-[#1e2d4a]">
            EWS Eligibility Verification &amp; Family Consent (2 Pages)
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

      <div className="mx-auto flex max-w-[900px] flex-col gap-6 print:max-w-none print:gap-0">
        {/* ==================== PAGE 1 OF 2 ==================== */}
        <article className="flex min-h-[1120px] flex-col justify-between bg-white px-8 py-7 shadow-[0_8px_30px_rgba(15,35,75,0.12)] sm:px-11 sm:py-9 print:min-h-0 print:break-after-page print:px-6 print:py-4 print:shadow-none">
          <div>
            <LetterheadHeader />

            {/* Title & Moksha Sewa Logo */}
            <section className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <h1 className="text-[22px] font-bold leading-snug text-[#0b1528] sm:text-[25px]">
                  आर्थिक पात्रता और प्रतिनिधि का सत्यापन
                </h1>
                <p className="mt-0.5 text-[15px] font-bold text-[#0b1528]">
                  EWS Eligibility and Representative Verification
                </p>
                <p className="mt-1 text-[11.5px] font-semibold tracking-wide text-[#243b61]">
                  MS-EWS-02 • REV 2.0 • AD-010 ELIGIBILITY &amp; LEGAL DOCUMENTS / PAGE 1 OF 2
                </p>
                <p className="mt-2 text-[13.5px] leading-snug text-[#4d5b73]">
                  पहले पहचान, संबंध/अधिकार और केस पर लागू दस्तावेज़ जाँचें। दाह-संस्कार की सहमति पृष्ठ 2 पर लें।
                </p>
                <p className="text-[12.5px] leading-snug text-[#4d5b73]">
                  Verify identity, relationship or authority and applicable documents. Record cremation consent on page 2.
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

            {/* Request ID & Case ID */}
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
                <span className="shrink-0">Case ID / केस</span>
                <input
                  type="text"
                  value={form.caseId}
                  onChange={(e) => update("caseId", e.target.value)}
                  placeholder="e.g. MS-26-1101"
                  className={inputLine}
                />
              </label>
            </div>

            {/* Section 1: Identity and authority */}
            <section className="mt-5">
              <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
                प्रतिनिधि की पहचान और अधिकार (Identity and authority)
              </h2>
              <table className="w-full border-collapse border border-[#b9c2cf]">
                <tbody>
                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">प्रतिनिधि का पूरा नाम और सत्यापित संपर्क</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Representative’s full name and verified contact</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.repNameContact}
                        onChange={(e) => update("repNameContact", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">मृतक का नाम और प्रतिनिधि का संबंध</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Deceased’s name and representative’s relationship</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.deceasedAndRelationship}
                        onChange={(e) => update("deceasedAndRelationship", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">फोटो ID का प्रकार और जाँच का तरीका</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Photo ID type and verification method (original sighted or other method)</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.photoIdMethod}
                        onChange={(e) => update("photoIdMethod", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">ID सत्यापन किसने और कब किया</p>
                      <p className="text-[11.5px] text-[#4d5b73]">ID checked by, date and time (no full ID number here)</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.idCheckedBy}
                        onChange={(e) => update("idCheckedBy", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr>
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">संबंध या प्रतिनिधित्व के अधिकार का आधार</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Basis for relationship or authority and its evidence reference</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.authorityBasis}
                        onChange={(e) => update("authorityBasis", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-1.5 text-[11.5px] leading-snug text-[#4d5b73]">
                आधार अनिवार्य नहीं है। पहचान पत्र की पूरी संख्या यहाँ न लिखें। कॉपी आवश्यक हो तभी सीमित पहुँच में रखें। / Aadhaar is not mandatory. Do not record a full ID number here. Retain a copy only if needed, with restricted access.
              </p>
            </section>

            {/* Section 2: Eligibility and applicable evidence */}
            <section className="mt-5">
              <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
                पात्रता और लागू प्रमाण (Eligibility and applicable evidence)
              </h2>
              <table className="w-full border-collapse border border-[#b9c2cf]">
                <thead>
                  <tr className="border-b border-[#cfd6e0] bg-[#eef2f7] text-left text-[13px] font-bold text-[#0b1528]">
                    <th scope="col" className="w-[36%] border-r border-[#cfd6e0] px-3 py-2">जाँच / Check</th>
                    <th scope="col" className="w-[15%] border-r border-[#cfd6e0] px-3 py-2">प्राप्ति / Received</th>
                    <th scope="col" className="w-[14%] border-r border-[#cfd6e0] px-3 py-2">स्थिति / Review</th>
                    <th scope="col" className="px-3 py-2">प्रमाण या कारण / Ref. or reason</th>
                  </tr>
                </thead>
                <tbody>
                  {evidenceRows.map((row, idx) => (
                    <tr key={row.key} className={idx < evidenceRows.length - 1 ? "border-b border-[#cfd6e0]" : ""}>
                      <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                        <p className="text-[13.5px] font-bold text-[#0b1528]">{row.hi}</p>
                        <p className="text-[11.5px] text-[#4d5b73]">{row.en}</p>
                      </th>
                      <td className="border-r border-[#cfd6e0] px-1.5 py-1.5 align-middle">
                        <input
                          type="text"
                          value={form[row.key].received}
                          onChange={(e) => updateEvidence(row.key, "received", e.target.value)}
                          className={cellInput}
                        />
                      </td>
                      <td className="border-r border-[#cfd6e0] px-1.5 py-1.5 align-middle">
                        <input
                          type="text"
                          value={form[row.key].review}
                          onChange={(e) => updateEvidence(row.key, "review", e.target.value)}
                          className={cellInput}
                        />
                      </td>
                      <td className="px-1.5 py-1.5 align-middle">
                        <input
                          type="text"
                          value={form[row.key].reason}
                          onChange={(e) => updateEvidence(row.key, "reason", e.target.value)}
                          className={cellInput}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1.5 text-[11.5px] leading-snug text-[#4d5b73]">
                दस्तावेज़ AD-010 में लिंक करें। पहचान का प्रमाण अपने-आप परिवार की ओर से सहमति देने का अधिकार नहीं देता। / Link evidence in AD-010. Photo ID alone does not establish authority to consent for the family.
              </p>
            </section>

            {/* Section 3: Signatures */}
            <section className="mt-4 grid grid-cols-1 border border-[#cfd6e0] sm:grid-cols-2">
              <div className="border-b border-[#cfd6e0] px-4 py-3 sm:border-b-0 sm:border-r">
                <h2 className="text-[13.5px] font-bold text-[#0b1528]">सत्यापनकर्ता / Verified by</h2>
                <div className="mt-2.5 flex flex-col gap-2.5">
                  <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                    <span className="shrink-0">नाम व हस्ताक्षर / Name and sign :</span>
                    <input
                      type="text"
                      value={form.p1VerifiedByName}
                      onChange={(e) => update("p1VerifiedByName", e.target.value)}
                      className={inputLine}
                    />
                  </label>
                  <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                    <span className="shrink-0">तारीख और समय / Date and time :</span>
                    <input
                      type="text"
                      value={form.p1VerifiedByDateTime}
                      onChange={(e) => update("p1VerifiedByDateTime", e.target.value)}
                      className={inputLine}
                    />
                  </label>
                </div>
              </div>
              <div className="px-4 py-3">
                <h2 className="text-[13.5px] font-bold text-[#0b1528]">अधिकृत समीक्षक / Authorised reviewer</h2>
                <div className="mt-2.5 flex flex-col gap-2.5">
                  <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                    <span className="shrink-0">नाम व हस्ताक्षर / Name and sign :</span>
                    <input
                      type="text"
                      value={form.p1ReviewerName}
                      onChange={(e) => update("p1ReviewerName", e.target.value)}
                      className={inputLine}
                    />
                  </label>
                  <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                    <span className="shrink-0">तारीख और समय / Date and time :</span>
                    <input
                      type="text"
                      value={form.p1ReviewerDateTime}
                      onChange={(e) => update("p1ReviewerDateTime", e.target.value)}
                      className={inputLine}
                    />
                  </label>
                </div>
              </div>
            </section>
          </div>

          <footer className="mt-6 pt-3 text-[11px] font-medium tracking-wide text-[#5a677d]">
            MS-EWS-02 / MOKSHA SEWA / SEWA SETU
          </footer>
        </article>

        {/* ==================== PAGE 2 OF 2 ==================== */}
        <article className="flex min-h-[1120px] flex-col justify-between bg-white px-8 py-7 shadow-[0_8px_30px_rgba(15,35,75,0.12)] sm:px-11 sm:py-9 print:min-h-0 print:px-6 print:py-4 print:shadow-none">
          <div>
            <LetterheadHeader />

            {/* Title & Moksha Sewa Logo */}
            <section className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <h1 className="text-[22px] font-bold leading-snug text-[#0b1528] sm:text-[25px]">
                  दाह-संस्कार के लिए परिवार की स्पष्ट सहमति
                </h1>
                <p className="mt-0.5 text-[15px] font-bold text-[#0b1528]">
                  Family Consent for Cremation
                </p>
                <p className="mt-1 text-[11.5px] font-semibold tracking-wide text-[#243b61]">
                  MS-EWS-02 • REV 2.0 • AD-009 CONSENT / AD-010 FINAL DECISION / PAGE 2 OF 2
                </p>
                <p className="mt-2 text-[13.5px] leading-snug text-[#4d5b73]">
                  दाह-संस्कार से पहले यह पृष्ठ भरें। केवल परिवहन की सहमति को दाह-संस्कार की सहमति न मानें।
                </p>
                <p className="text-[12.5px] leading-snug text-[#4d5b73]">
                  Complete before cremation. Consent to transport alone is not consent to arrange cremation.
                </p>
              </div>
              <div className="flex shrink-0 items-center justify-center sm:pt-1">
                <Image
                  src="/images/moksha-sewa-logo-light.png"
                  alt="Moksha Sewa"
                  width={165}
                  height={120}
                  className="h-[96px] w-auto object-contain"
                />
              </div>
            </section>

            {/* Request ID & Case ID */}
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
                <span className="shrink-0">Case ID / केस</span>
                <input
                  type="text"
                  value={form.caseId}
                  onChange={(e) => update("caseId", e.target.value)}
                  placeholder="e.g. MS-26-1101"
                  className={inputLine}
                />
              </label>
            </div>

            {/* Section 1: Representative's declaration */}
            <section className="mt-5">
              <h2 className="text-[15.5px] font-bold text-[#0b1528]">
                परिवार प्रतिनिधि की घोषणा (Representative’s declaration)
              </h2>
              <p className="mt-1 text-[12.5px] leading-snug text-[#1e2d4a]">
                मैं नीचे दर्ज मृतक का सत्यापित वयस्क परिवार सदस्य या विधिवत अधिकृत प्रतिनिधि हूँ। मैं अपनी जानकारी के अनुसार किसी भी ज्ञात आपत्ति या विवाद का विवरण नीचे दूँगा/दूँगी। Moksha Sewa से मेरा अनुरोध केवल चुनी गई निःशुल्क सहायता के लिए है।
              </p>
              <p className="mb-2 mt-1 text-[11.5px] leading-snug text-[#4d5b73]">
                I am the verified adult family member or duly authorised representative of the deceased named below. I will disclose any objection or dispute known to me. My request to Moksha Sewa is limited to the free assistance selected below.
              </p>

              <table className="w-full border-collapse border border-[#b9c2cf]">
                <tbody>
                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">मृतक का पूरा नाम और प्रतिनिधि का नाम</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Deceased’s full name and representative’s name</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.p2DeceasedRepNames}
                        onChange={(e) => update("p2DeceasedRepNames", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">संबंध या अधिकार का सत्यापित संदर्भ</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Verified relationship or authority reference from page 1</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.p2VerifiedRef}
                        onChange={(e) => update("p2VerifiedRef", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">अनुरोध और सहमति का दायरा</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Scope of request and consent (mark applicable)</p>
                    </th>
                    <td className="px-3 py-2 align-middle">
                      <div className="flex flex-wrap items-center gap-5">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-[13.5px] text-[#0b1528]">
                          <input
                            type="checkbox"
                            checked={form.scopeArrangeCremation}
                            onChange={(e) => update("scopeArrangeCremation", e.target.checked)}
                            className="h-[15px] w-[15px] rounded-[2px] border border-[#5a677d] accent-[#0d4c92]"
                          />
                          <span>दाह-संस्कार की व्यवस्था / Arrange cremation</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-2 text-[13.5px] text-[#0b1528]">
                          <input
                            type="checkbox"
                            checked={form.scopeTransport}
                            onChange={(e) => update("scopeTransport", e.target.checked)}
                            className="h-[15px] w-[15px] rounded-[2px] border border-[#5a677d] accent-[#0d4c92]"
                          />
                          <span>परिवहन / Transport</span>
                        </label>
                      </div>
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">श्मशान या स्थान और विशेष निर्देश</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Agreed crematorium/location and any specific instructions</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.crematoriumLocation}
                        onChange={(e) => update("crematoriumLocation", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">ज्ञात आपत्ति / विवाद या परिवार की अनुपस्थिति</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Known objection, dispute or absence of family. Record details.</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.knownObjection}
                        onChange={(e) => update("knownObjection", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">प्रतिनिधि का हस्ताक्षर या अंगूठा निशान, तारीख व समय</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Representative’s signature/thumb impression, date and time</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.repSignatureDateTime}
                        onChange={(e) => update("repSignatureDateTime", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr>
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">गवाह या पढ़कर समझाने वाला, यदि लागू हो</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Witness or interpreter, if used: name, signature, date/time</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.witnessInterpreter}
                        onChange={(e) => update("witnessInterpreter", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Section 2: Review and dispatch */}
            <section className="mt-5">
              <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
                समीक्षा और कार्रवाई (Review and dispatch)
              </h2>
              <table className="w-full border-collapse border border-[#b9c2cf]">
                <tbody>
                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">सहमति और लागू सरकारी अनुमति के संदर्भ</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Consent evidence ref. (AD-009) and official clearance ref. (AD-010), if applicable</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.consentClearanceRefs}
                        onChange={(e) => update("consentClearanceRefs", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>

                  <tr className="border-b border-[#cfd6e0]">
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">पात्रता निर्णय और प्रेषण स्थिति</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Eligibility / Dispatch</p>
                    </th>
                    <td className="px-3 py-2 align-middle">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                          <span className="shrink-0">Eligibility:</span>
                          <input
                            type="text"
                            value={form.eligibilityDecision}
                            onChange={(e) => update("eligibilityDecision", e.target.value)}
                            className={cellInput}
                          />
                        </label>
                        <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                          <span className="shrink-0">Dispatch:</span>
                          <input
                            type="text"
                            value={form.dispatchStatus}
                            onChange={(e) => update("dispatchStatus", e.target.value)}
                            className={cellInput}
                          />
                        </label>
                      </div>
                    </td>
                  </tr>

                  <tr>
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">रोक का कारण या आगे की कार्रवाई</p>
                      <p className="text-[11.5px] text-[#4d5b73]">Hold reason / next action</p>
                    </th>
                    <td className="px-2 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form.holdReasonNextAction}
                        onChange={(e) => update("holdReasonNextAction", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-1.5 text-[11.5px] leading-snug text-[#4d5b73]">
                ज्ञात आपत्ति, अस्पष्ट अधिकार या लंबित सरकारी अनुमति में रुकें। परिवार की अनुपस्थिति सहमति नहीं है। / Stop for known objection, unclear authority or pending applicable clearance. Absence is not consent.
              </p>
            </section>

            {/* Section 3: Signatures */}
            <section className="mt-4 grid grid-cols-1 border border-[#cfd6e0] sm:grid-cols-2">
              <div className="border-b border-[#cfd6e0] px-4 py-3 sm:border-b-0 sm:border-r">
                <h2 className="text-[13.5px] font-bold text-[#0b1528]">सहमति दर्ज करने वाला / Recorded by</h2>
                <div className="mt-2.5 flex flex-col gap-2.5">
                  <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                    <span className="shrink-0">नाम व हस्ताक्षर / Name and sign :</span>
                    <input
                      type="text"
                      value={form.p2RecordedByName}
                      onChange={(e) => update("p2RecordedByName", e.target.value)}
                      className={inputLine}
                    />
                  </label>
                  <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                    <span className="shrink-0">तारीख और समय / Date and time:</span>
                    <input
                      type="text"
                      value={form.p2RecordedByDateTime}
                      onChange={(e) => update("p2RecordedByDateTime", e.target.value)}
                      className={inputLine}
                    />
                  </label>
                </div>
              </div>
              <div className="px-4 py-3">
                <h2 className="text-[13.5px] font-bold text-[#0b1528]">अधिकृत समीक्षक / Authorised reviewer</h2>
                <div className="mt-2.5 flex flex-col gap-2.5">
                  <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                    <span className="shrink-0">नाम व हस्ताक्षर / Name and sign :</span>
                    <input
                      type="text"
                      value={form.p2ReviewerName}
                      onChange={(e) => update("p2ReviewerName", e.target.value)}
                      className={inputLine}
                    />
                  </label>
                  <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                    <span className="shrink-0">तारीख और समय / Date and time:</span>
                    <input
                      type="text"
                      value={form.p2ReviewerDateTime}
                      onChange={(e) => update("p2ReviewerDateTime", e.target.value)}
                      className={inputLine}
                    />
                  </label>
                </div>
              </div>
            </section>
          </div>

          <footer className="mt-6 pt-3 text-[11px] font-medium tracking-wide text-[#5a677d]">
            MS-EWS-02 / MOKSHA SEWA / SEWA SETU
          </footer>
        </article>
      </div>
    </div>
  );
}
