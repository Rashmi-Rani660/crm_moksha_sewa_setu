"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Printer, RotateCcw, Save } from "lucide-react";

type DocRow = {
  received: string;
  review: string;
  issuerRef: string;
};

type MsUb02Data = {
  requestId: string;
  caseId: string;
  writtenDirection: DocRow;
  deathRecord: DocRow;
  identificationEfforts: DocRow;
  bodyTagMatch: DocRow;
  inquestOrder: DocRow;
  handoverStatus: DocRow;
  officialRefIssuer: string;
  writtenScopeLastRites: string;
  newClaimantHold: string;
  eligibility: string;
  clearance: string;
  decision: string;
  dispatch: string;
  holdReasonEscalation: string;
  verifiedByName: string;
  verifiedByDateTime: string;
  reviewerName: string;
  reviewerDateTime: string;
};

const STORAGE_KEY = "sewa-setu:form:ms-ub-02";

const emptyDoc = (): DocRow => ({ received: "", review: "", issuerRef: "" });

const initialData: MsUb02Data = {
  requestId: "",
  caseId: "",
  writtenDirection: emptyDoc(),
  deathRecord: emptyDoc(),
  identificationEfforts: emptyDoc(),
  bodyTagMatch: emptyDoc(),
  inquestOrder: emptyDoc(),
  handoverStatus: emptyDoc(),
  officialRefIssuer: "",
  writtenScopeLastRites: "",
  newClaimantHold: "",
  eligibility: "",
  clearance: "",
  decision: "",
  dispatch: "",
  holdReasonEscalation: "",
  verifiedByName: "",
  verifiedByDateTime: "",
  reviewerName: "",
  reviewerDateTime: "",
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

export default function MsUb02Form() {
  const [form, setForm] = useState<MsUb02Data>(initialData);
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MsUb02Data>;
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

  const update = <K extends keyof MsUb02Data>(key: K, value: MsUb02Data[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (savedNotice) setSavedNotice("");
  };

  type DocKey =
    | "writtenDirection"
    | "deathRecord"
    | "identificationEfforts"
    | "bodyTagMatch"
    | "inquestOrder"
    | "handoverStatus";

  const updateDoc = (key: DocKey, field: keyof DocRow, value: string) => {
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

  const docRows: Array<{ key: DocKey; hi: string; en: string }> = [
    {
      key: "writtenDirection",
      hi: "केस-विशिष्ट लिखित निर्देश और पुलिस रिलीज़",
      en: "Written direction and police release (as applicable)",
    },
    {
      key: "deathRecord",
      hi: "मृत्यु रिकॉर्ड या आधिकारिक संदर्भ",
      en: "Death record or official reference",
    },
    {
      key: "identificationEfforts",
      hi: "पहचान प्रयास और दावेदार की स्थिति",
      en: "Identification efforts and claim status from authority",
    },
    {
      key: "bodyTagMatch",
      hi: "बॉडी टैग और केस संदर्भ का मिलान",
      en: "Body tag and official case reference match",
    },
    {
      key: "inquestOrder",
      hi: "पंचायतनामा, पोस्टमार्टम या अन्य आदेश",
      en: "Inquest, post-mortem or other order, where applicable",
    },
    {
      key: "handoverStatus",
      hi: "लागू सुपुर्दगी रिकॉर्ड या रिलीज़ की स्थिति",
      en: "Handover record or release status, as applicable",
    },
  ];

  return (
    <div className="min-h-screen bg-[#e9eef5] px-3 py-6 text-[#111b2e] print:bg-white print:p-0">
      {/* Utility toolbar (hidden in print) */}
      <div className="mx-auto mb-4 flex max-w-[900px] flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#cfd8e6] bg-white px-4 py-2.5 shadow-sm print:hidden">
        <div className="flex items-center gap-2.5">
          <span className="rounded-[5px] bg-[#0d4c92] px-2.5 py-1 text-[12px] font-bold tracking-wide text-white">
            MS-UB-02
          </span>
          <span className="text-[14px] font-semibold text-[#1e2d4a]">
            Unclaimed Body Verification and Authority Clearance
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
                लावारिस शव की अनुमति और दस्तावेज़ सत्यापन
              </h1>
              <p className="mt-0.5 text-[15px] font-bold text-[#0b1528]">
                Unclaimed Body Verification and Authority Clearance
              </p>
              <p className="mt-1 text-[11.5px] font-semibold tracking-wide text-[#243b61]">
                MS-UB-02 • REV 2.0 • AD-010 ELIGIBILITY &amp; VERIFICATION / LEGAL DOCUMENTS &amp; CLEARANCE
              </p>
              <p className="mt-2 text-[13.5px] leading-snug text-[#4d5b73]">
                Moksha Sewa स्वयं किसी शव को लावारिस घोषित नहीं करती। जिस कार्य की लिखित अनुमति हो, केवल वही करें।
              </p>
              <p className="text-[12.5px] leading-snug text-[#4d5b73]">
                Moksha Sewa does not determine unclaimed status. Proceed only within the scope of the authority’s written direction.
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
                placeholder="e.g. REQ-26-1100"
                className={inputLine}
              />
            </label>
            <label className="flex items-end gap-2 text-[13.5px] font-bold text-[#0b1528]">
              <span className="shrink-0">Case ID / केस</span>
              <input
                type="text"
                value={form.caseId}
                onChange={(e) => update("caseId", e.target.value)}
                placeholder="e.g. MS-26-1100"
                className={inputLine}
              />
            </label>
          </div>

          {/* Section 1: Document register */}
          <section className="mt-5">
            <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
              दस्तावेज़ रजिस्टर (Document register)
            </h2>
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <thead>
                <tr className="border-b border-[#cfd6e0] bg-[#eef2f7] text-left text-[13px] font-bold text-[#0b1528]">
                  <th scope="col" className="w-[36%] border-r border-[#cfd6e0] px-3 py-2">दस्तावेज़ / Document</th>
                  <th scope="col" className="w-[15%] border-r border-[#cfd6e0] px-3 py-2">प्राप्ति / Received</th>
                  <th scope="col" className="w-[14%] border-r border-[#cfd6e0] px-3 py-2">जाँच / Review</th>
                  <th scope="col" className="px-3 py-2">जारीकर्ता और संदर्भ / Issuer and ref.</th>
                </tr>
              </thead>
              <tbody>
                {docRows.map((row, idx) => (
                  <tr key={row.key} className={idx < docRows.length - 1 ? "border-b border-[#cfd6e0]" : ""}>
                    <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                      <p className="text-[13.5px] font-bold text-[#0b1528]">{row.hi}</p>
                      <p className="text-[11.5px] text-[#4d5b73]">{row.en}</p>
                    </th>
                    <td className="border-r border-[#cfd6e0] px-1.5 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form[row.key].received}
                        onChange={(e) => updateDoc(row.key, "received", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                    <td className="border-r border-[#cfd6e0] px-1.5 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form[row.key].review}
                        onChange={(e) => updateDoc(row.key, "review", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                    <td className="px-1.5 py-1.5 align-middle">
                      <input
                        type="text"
                        value={form[row.key].issuerRef}
                        onChange={(e) => updateDoc(row.key, "issuerRef", e.target.value)}
                        className={cellInput}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1.5 text-[11.5px] leading-snug text-[#4d5b73]">
              प्राप्ति की तारीख और सत्यापन की स्थिति अलग लिखें। प्राप्त ≠ सत्यापित। प्रमाण AD-010 में लिंक करें। / Record receipt and review separately. Received does not mean verified. Link evidence in AD-010.
            </p>
          </section>

          {/* Section 2: Scope and decision */}
          <section className="mt-5">
            <h2 className="mb-1.5 text-[15.5px] font-bold text-[#0b1528]">
              अनुमति की सीमा और निर्णय (Scope and decision)
            </h2>
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <tbody>
                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="w-[41%] border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">आदेश संख्या, तारीख और अधिकारी का पद</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Official reference/date, issuer and designation</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.officialRefIssuer}
                      onChange={(e) => update("officialRefIssuer", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">लिखित रूप से अनुमत कार्य और अंतिम संस्कार विधि</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Written scope and approved method of last rites</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.writtenScopeLastRites}
                      onChange={(e) => update("writtenScopeLastRites", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">कोई नया दावा, आपत्ति, अंतर या लंबित रोक</p>
                    <p className="text-[11.5px] text-[#4d5b73]">New claimant, objection, mismatch or active hold</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.newClaimantHold}
                      onChange={(e) => update("newClaimantHold", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">पात्रता और प्राधिकारी की अनुमति</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Eligibility / Authority clearance</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Eligibility:</span>
                        <input
                          type="text"
                          value={form.eligibility}
                          onChange={(e) => update("eligibility", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Clearance:</span>
                        <input
                          type="text"
                          value={form.clearance}
                          onChange={(e) => update("clearance", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                    </div>
                  </td>
                </tr>

                <tr className="border-b border-[#cfd6e0]">
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">अंतिम निर्णय और प्रेषण स्थिति</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Final decision / Dispatch</p>
                  </th>
                  <td className="px-3 py-2 align-middle">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Decision:</span>
                        <input
                          type="text"
                          value={form.decision}
                          onChange={(e) => update("decision", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#1b273d]">
                        <span className="shrink-0">Dispatch:</span>
                        <input
                          type="text"
                          value={form.dispatch}
                          onChange={(e) => update("dispatch", e.target.value)}
                          className={cellInput}
                        />
                      </label>
                    </div>
                  </td>
                </tr>

                <tr>
                  <th scope="row" className="border-r border-[#cfd6e0] px-3 py-2 text-left align-top font-normal">
                    <p className="text-[13.5px] font-bold text-[#0b1528]">रोक का कारण या किसे सूचित किया</p>
                    <p className="text-[11.5px] text-[#4d5b73]">Hold reason and escalation reference</p>
                  </th>
                  <td className="px-2 py-1.5 align-middle">
                    <input
                      type="text"
                      value={form.holdReasonEscalation}
                      onChange={(e) => update("holdReasonEscalation", e.target.value)}
                      className={cellInput}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="mt-1.5 text-[11.5px] leading-snug text-[#4d5b73]">
              निर्देश अस्पष्ट हो या दावा/रोक लंबित हो तो कार्रवाई रोकें। मौखिक निर्देश या समय बीतना अनुमति नहीं है। / Stop for unclear direction or unresolved claim/hold. Oral instructions or elapsed time do not authorise action.
            </p>
          </section>

          {/* Section 3: Signatures */}
          <section className="mt-4 grid grid-cols-1 border border-[#cfd6e0] sm:grid-cols-2">
            <div className="border-b border-[#cfd6e0] px-4 py-3 sm:border-b-0 sm:border-r">
              <h2 className="text-[13.5px] font-bold text-[#0b1528]">दस्तावेज़ सत्यापनकर्ता / Verified by</h2>
              <div className="mt-2.5 flex flex-col gap-2.5">
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">नाम व हस्ताक्षर / Name and sign :</span>
                  <input
                    type="text"
                    value={form.verifiedByName}
                    onChange={(e) => update("verifiedByName", e.target.value)}
                    className={inputLine}
                  />
                </label>
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">तारीख और समय / Date and time:</span>
                  <input
                    type="text"
                    value={form.verifiedByDateTime}
                    onChange={(e) => update("verifiedByDateTime", e.target.value)}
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
                    value={form.reviewerName}
                    onChange={(e) => update("reviewerName", e.target.value)}
                    className={inputLine}
                  />
                </label>
                <label className="flex items-end gap-2 text-[12px] text-[#4d5b73]">
                  <span className="shrink-0">तारीख और समय / Date and time:</span>
                  <input
                    type="text"
                    value={form.reviewerDateTime}
                    onChange={(e) => update("reviewerDateTime", e.target.value)}
                    className={inputLine}
                  />
                </label>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-6 pt-3 text-[11px] font-medium tracking-wide text-[#5a677d]">
          MS-UB-02 / MOKSHA SEWA / SEWA SETU
        </footer>
      </article>
    </div>
  );
}
