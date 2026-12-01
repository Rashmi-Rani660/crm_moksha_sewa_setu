"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Printer, RotateCcw, Save } from "lucide-react";

type MsUb05Data = {
  letterRef: string;
  letterDate: string;
  recipientName: string;
  recipientDesignation: string;
  officeOrPoliceStation: string;
  writtenDirectionNo: string;
  writtenDirectionDate: string;
  officialCaseOrGdRef: string;
  bodyTagNo: string;
  sewaSetuCaseId: string;
  sewaSetuRequestId: string;
  crematorium: string;
  cremationDate: string;
  cremationTime: string;
  receiptNo: string;
  registerRef: string;
  assistanceProvided: string;
  enclosures: string;
  signatoryName: string;
  signatoryDesignation: string;
  signature: string;
  officialContact: string;
};

const STORAGE_KEY = "sewa-setu:form:ms-ub-05";

const initialData: MsUb05Data = {
  letterRef: "",
  letterDate: "",
  recipientName: "",
  recipientDesignation: "",
  officeOrPoliceStation: "",
  writtenDirectionNo: "",
  writtenDirectionDate: "",
  officialCaseOrGdRef: "",
  bodyTagNo: "",
  sewaSetuCaseId: "",
  sewaSetuRequestId: "",
  crematorium: "",
  cremationDate: "",
  cremationTime: "",
  receiptNo: "",
  registerRef: "",
  assistanceProvided: "",
  enclosures: "",
  signatoryName: "",
  signatoryDesignation: "",
  signature: "",
  officialContact: "",
};

const cellInput =
  "w-full rounded-[4px] bg-transparent px-2 py-0.5 text-[13.5px] text-[#0b1528] outline-none transition-colors placeholder:text-[#8d99ab] focus:bg-[#f4f7fc] focus:ring-1 focus:ring-[#93afd8]";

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

export default function MsUb05Form() {
  const [form, setForm] = useState<MsUb05Data>(initialData);
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MsUb05Data>;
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

  const update = <K extends keyof MsUb05Data>(key: K, value: MsUb05Data[K]) => {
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

  const renderRow = (key: keyof MsUb05Data, hi: string, en: string, sub?: string) => (
    <tr key={key} className="border-b border-[#cfd6e0] last:border-b-0">
      <th scope="row" className="w-[42%] border-r border-[#cfd6e0] px-3 py-1.5 text-left align-middle font-normal">
        <p className="text-[13px] text-[#0b1528]">
          <span className="font-bold">{hi}</span>
          <span className="text-[#4d5b73]"> / {en}</span>
        </p>
        {sub && <p className="text-[11px] text-[#4d5b73]">{sub}</p>}
      </th>
      <td className="px-2 py-1 align-middle">
        <input
          type="text"
          value={form[key]}
          onChange={(e) => update(key, e.target.value)}
          className={cellInput}
        />
      </td>
    </tr>
  );

  return (
    <div className="min-h-screen bg-[#e9eef5] px-3 py-6 text-[#111b2e] print:bg-white print:p-0">
      {/* Utility toolbar (hidden in print) */}
      <div className="mx-auto mb-4 flex max-w-[900px] flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#cfd8e6] bg-white px-4 py-2.5 shadow-sm print:hidden">
        <div className="flex items-center gap-2.5">
          <span className="rounded-[5px] bg-[#0d4c92] px-2.5 py-1 text-[12px] font-bold tracking-wide text-white">
            MS-UB-05
          </span>
          <span className="text-[14px] font-semibold text-[#1e2d4a]">
            Cremation Completion Notice to Authority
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

          {/* Title & Moksha Sewa Logo */}
          <section className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <h1 className="text-[22px] font-bold leading-snug text-[#0b1528] sm:text-[25px]">
                प्राधिकारी को दाह-संस्कार पूर्णता सूचना
              </h1>
              <p className="mt-0.5 text-[15px] font-bold text-[#0b1528]">
                Cremation Completion Notice to Authority
              </p>
            </div>
            <div className="flex shrink-0 items-center justify-center">
              <Image
                src="/images/moksha-sewa-logo-light.png"
                alt="Moksha Sewa"
                width={165}
                height={120}
                className="h-[88px] w-auto object-contain"
                priority
              />
            </div>
          </section>

          {/* Main Field / Details Table */}
          <section className="mt-3">
            <table className="w-full border-collapse border border-[#b9c2cf]">
              <thead>
                <tr className="bg-[#0d4c92] text-left text-[13.5px] font-bold text-white">
                  <th scope="col" className="w-[42%] border-r border-white/25 px-3 py-2">
                    फ़ील्ड / Field
                  </th>
                  <th scope="col" className="px-3 py-2">
                    भरने का विवरण / Details to enter
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Sub-section 1 */}
                <tr className="border-b border-[#cfd6e0] bg-[#eaf0f7]">
                  <th colSpan={2} className="px-3 py-1.5 text-left text-[13.5px] font-bold text-[#0b1528]">
                    पत्र और प्राप्तकर्ता <span className="font-normal text-[#4d5b73]">/ Letter and recipient</span>
                  </th>
                </tr>
                {renderRow("letterRef", "पत्रांक", "Letter ref.")}
                {renderRow("letterDate", "पत्र की तारीख", "Letter date")}
                {renderRow("recipientName", "प्राप्तकर्ता का नाम", "Recipient name")}
                {renderRow("recipientDesignation", "प्राप्तकर्ता का पदनाम", "Recipient designation")}
                {renderRow("officeOrPoliceStation", "कार्यालय या थाना", "Office or police station")}

                {/* Subject Statement */}
                <tr className="border-b border-[#cfd6e0] bg-white">
                  <td colSpan={2} className="px-3 py-2.5 text-[12.5px] leading-[1.45] text-[#0b1528]">
                    <p className="font-bold">विषय — लिखित निर्देश के अंतर्गत दाह-संस्कार सहायता की सूचना</p>
                    <p className="italic text-[#4d5b73]">Subject — Notice of cremation assistance under written direction</p>
                    <p className="mt-1.5">
                      महोदय / महोदया, नीचे दर्ज लिखित निर्देश के अनुसार Namo Gange Trust की पहल Moksha Sewa ने इस मामले में दाह-संस्कार से संबंधित निःशुल्क सहायता दी। कृपया यह सूचना अपने केस रिकॉर्ड में दर्ज करें।
                    </p>
                    <p className="mt-1 italic text-[#4d5b73]">
                      Sir / Madam, Under the written direction below, Moksha Sewa, an initiative of Namo Gange Trust, provided free cremation assistance in this case. Please place this notice on the relevant official record.
                    </p>
                  </td>
                </tr>

                {/* Sub-section 2 */}
                <tr className="border-b border-[#cfd6e0] bg-[#eaf0f7]">
                  <th colSpan={2} className="px-3 py-1.5 text-left text-[13.5px] font-bold text-[#0b1528]">
                    निर्देश और केस संदर्भ <span className="font-normal text-[#4d5b73]">/ Direction and case references</span>
                  </th>
                </tr>
                {renderRow("writtenDirectionNo", "लिखित निर्देश संख्या", "Written direction no.")}
                {renderRow("writtenDirectionDate", "लिखित निर्देश की तारीख", "Written direction date")}
                {renderRow("officialCaseOrGdRef", "आधिकारिक केस या GD संदर्भ", "Official case or GD ref.")}
                {renderRow("bodyTagNo", "बॉडी टैग संख्या", "Body tag no.")}
                {renderRow("sewaSetuCaseId", "Sewa Setu केस संख्या", "Sewa Setu Case ID")}
                {renderRow("sewaSetuRequestId", "Sewa Setu अनुरोध संख्या", "Sewa Setu Request ID")}

                {/* Sub-section 3 */}
                <tr className="border-b border-[#cfd6e0] bg-[#eaf0f7]">
                  <th colSpan={2} className="px-3 py-1.5 text-left text-[13.5px] font-bold text-[#0b1528]">
                    दाह-संस्कार और सेवा विवरण <span className="font-normal text-[#4d5b73]">/ Cremation and assistance details</span>
                  </th>
                </tr>
                {renderRow("crematorium", "श्मशान का नाम", "Crematorium")}
                {renderRow("cremationDate", "दाह-संस्कार की तारीख", "Cremation date")}
                {renderRow("cremationTime", "दाह-संस्कार का समय", "Cremation time")}
                {renderRow("receiptNo", "श्मशान रसीद संख्या, यदि उपलब्ध", "Receipt no., if available")}
                {renderRow("registerRef", "श्मशान रजिस्टर संदर्भ, यदि उपलब्ध", "Register ref., if available")}
                {renderRow("assistanceProvided", "Moksha Sewa द्वारा दी गई सहायता", "Assistance provided")}
                {renderRow("enclosures", "संलग्नक", "Enclosures", "श्मशान प्रमाण व अन्य रिकॉर्ड / Evidence and other records")}

                {/* Sub-section 4 */}
                <tr className="border-b border-[#cfd6e0] bg-[#eaf0f7]">
                  <th colSpan={2} className="px-3 py-1.5 text-left text-[13.5px] font-bold text-[#0b1528]">
                    Namo Gange Trust की ओर से <span className="font-normal text-[#4d5b73]">/ For Namo Gange Trust</span>
                  </th>
                </tr>
                {renderRow("signatoryName", "अधिकृत हस्ताक्षरकर्ता का नाम", "Authorised signatory’s name")}
                {renderRow("signatoryDesignation", "हस्ताक्षरकर्ता का पदनाम", "Signatory designation")}
                {renderRow("signature", "हस्ताक्षर", "Signature")}
                {renderRow("officialContact", "आधिकारिक संपर्क", "Official contact")}
              </tbody>
            </table>

            <p className="mt-2 text-[11.5px] text-[#4d5b73]">
              कार्यालय रिकॉर्ड / Office record — Sewa Setu केस में प्रेषण प्रमाण रखें। Retain proof of dispatch with the Sewa Setu case.
            </p>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-6 pt-3 text-[11px] font-medium tracking-wide text-[#5a677d]">
          MS-UB-05 / MOKSHA SEWA / SEWA SETU
        </footer>
      </article>
    </div>
  );
}
