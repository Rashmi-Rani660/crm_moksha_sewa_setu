"use client";

import { authorizedRequest } from "@/lib/api/authorized";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { choose, number, text, type CrmRecord } from "./data";

/**
 * Small action kit for register-style screens (SA-061 … SA-070): run a CRM action on the
 * selected record with its current version, ask for a value, pick a related record, export the
 * visible register. Every write goes through useCrmMutation, so mounted queries refresh after it.
 */
export function useRecordActions(show: (message: string) => void) {
  const mutation = useCrmMutation(show);
  const access = useCrmAccess();

  /** A typed value, or undefined when cancelled / shorter than `min` characters. */
  const ask = (label: string, min = 1, initial = ""): string | undefined => {
    const value = window.prompt(label, initial)?.trim();
    if (!value) return undefined;
    if (value.length < min) {
      show(`Please enter at least ${min} characters.`);
      return undefined;
    }
    return value;
  };

  /** Choose one record from an API list (numbered prompt). */
  const pick = async (endpoint: string, label: string, key = "name"): Promise<CrmRecord | undefined> => {
    const rows = (await authorizedRequest<CrmRecord[]>(endpoint)).data ?? [];
    if (!rows.length) {
      show("Nothing available to choose from.");
      return undefined;
    }
    return choose(rows, label, key);
  };

  /** The record's version, or a message when no record is selected yet. */
  const versionOf = (record?: CrmRecord | null): number | undefined => {
    const v = number(record?.version);
    if (!record || !text(record.id, "") || v === undefined) {
      show("Select a record in the register first.");
      return undefined;
    }
    return v;
  };

  const post = <T = CrmRecord>(path: string, body: CrmRecord | undefined, success: string, method: "POST" | "PATCH" | "DELETE" = "POST") =>
    mutation.run<T>(path, { method, ...(body ? { body } : {}) }, success);

  return { ...access, mutation, busy: mutation.busy, ask, pick, versionOf, post };
}

/** Lets the user choose a plain-text file (.txt / .md) and returns its name and text. */
export function pickTextFile(accept = ".txt,.md,text/plain,text/markdown", maxBytes = 200_000): Promise<{ name: string; text: string } | undefined> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(undefined);
      if (file.size > maxBytes) return reject(new Error(`The file is larger than ${Math.round(maxBytes / 1000)} KB.`));
      file.text().then((text) => resolve({ name: file.name, text }), reject);
    };
    input.click();
  });
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Opens a read-only reading window. Each section is shown side by side; all text is escaped.
 * Used for document previews and version comparisons.
 */
export function openReadingWindow(title: string, sections: { heading: string; body: string }[]) {
  const w = window.open("", "_blank", "noopener=no,width=1100,height=800");
  if (!w) return false;
  const cols = sections
    .map((s) => `<section><h2>${escapeHtml(s.heading)}</h2><pre>${escapeHtml(s.body)}</pre></section>`)
    .join("");
  w.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
      body{font-family:Segoe UI,Arial,sans-serif;margin:0;padding:20px;color:#1e293b;background:#f8fafc}
      h1{font-size:20px;margin:0 0 14px} main{display:grid;grid-template-columns:repeat(${Math.max(1, sections.length)},1fr);gap:14px}
      section{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:14px}
      h2{font-size:15px;margin:0 0 8px;color:#1d4ed8} pre{white-space:pre-wrap;font:14px/1.6 Segoe UI,Arial,sans-serif;margin:0}
    </style></head><body><h1>${escapeHtml(title)}</h1><main>${cols}</main></body></html>`,
  );
  w.document.close();
  return true;
}

/** The current time. Kept outside components so render code stays pure (react-hooks/purity). */
export const nowMs = () => Date.now();

/** Downloads the given rows as a CSV file (Excel-friendly, UTF-8 with BOM). */
export function downloadCsv(fileName: string, header: string[], rows: (string | number | undefined | null)[][]) {
  const cell = (v: unknown) => {
    const s = v === undefined || v === null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
