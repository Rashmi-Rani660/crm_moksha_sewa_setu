"use client";

import { useState } from "react";
import { authorizedRequest } from "@/lib/api/authorized";
import { readTokens } from "@/lib/auth/session";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { qs, rangeQuery, useCrmQuery, useDebounced } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, reason, records, text, type CrmRecord } from "./data";
import { humanize, shortDateTime } from "@/lib/format";
import type { Row, Screen } from "@/components/dashboards/super-admin/pages/sa07x/types";

const BASE_URL = (process.env.NEXT_PUBLIC_CRM_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1/crm").replace(/\/$/, "");

export async function downloadCrmBlob(path: string, filename: string, show: (m: string) => void) {
  const token = readTokens()?.accessToken;
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    show(`Download failed (${res.status})`);
    return;
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function useSa07xScreen(id: string, original: Screen, show: (m: string) => void) {
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search.trim());
  const { can, profile } = useCrmAccess(true);
  const mutation = useCrmMutation(show);

  const drDrills = useCrmQuery<CrmRecord[]>(id === "SA-071" && can("backup.view") ? "/backup/dr/drills?limit=50" : null);
  const drReady = useCrmQuery<CrmRecord>(id === "SA-071" && can("backup.view") ? "/backup/dr/readiness" : null);
  const integrations = useCrmQuery<{ summary?: CrmRecord; items?: CrmRecord[] }>(id === "SA-072" && can("integrations.view") ? "/integrations" : null);
  const intRetries = useCrmQuery<CrmRecord[]>(id === "SA-072" && can("integrations.view") ? "/integrations/retries?limit=50" : null);
  const intHistory = useCrmQuery<CrmRecord[]>(id === "SA-072" && can("integrations.view") ? "/integrations/history?limit=50" : null);
  const audit = useCrmQuery<CrmRecord[]>(id === "SA-073" && can("audit.view") ? `/audit-logs${qs({ limit: 100, search: debounced || undefined })}` : null);
  const auditIntegrity = useCrmQuery<CrmRecord>(id === "SA-073" && can("audit.view") ? "/audit-logs/integrity" : null);
  const lockdowns = useCrmQuery<CrmRecord[]>(id === "SA-074" && can("security.view") ? "/security/lockdowns?limit=50" : null);
  const lockSummary = useCrmQuery<CrmRecord>(id === "SA-074" && can("security.view") ? "/security/lockdowns/summary" : null);
  const settings = useCrmQuery<CrmRecord[]>(id === "SA-075" && can("settings.view") ? "/settings" : null);
  const tickets = useCrmQuery<CrmRecord[]>(id === "SA-076" && profile ? `/support/tickets${qs({ limit: 100, search: debounced || undefined })}` : null);
  const ticketStats = useCrmQuery<CrmRecord>(id === "SA-076" && can("settings.view") ? "/support/tickets/stats" : null);
  const reportCat = useCrmQuery<CrmRecord[]>(id === "SA-077" && can("reports.view") ? "/reports/catalogue" : null);
  const dailyRep = useCrmQuery<CrmRecord[]>(id === "SA-077" && can("reports.view") ? "/reports/daily?limit=50" : null);
  const impact = useCrmQuery<CrmRecord>(id === "SA-078" && can("reports.view") ? `/reports/analytics/impact?${rangeQuery()}` : null);
  const centreAnalytics = useCrmQuery<CrmRecord>(id === "SA-079" && can("reports.view") ? `/reports/analytics/centres?${rangeQuery()}` : null);
  const commAnalytics = useCrmQuery<CrmRecord>(id === "SA-080" && can("reports.view") ? `/reports/analytics/communication?${rangeQuery()}` : null);
  const builderCat = useCrmQuery<CrmRecord[]>(id === "SA-081" && can("reports.view") ? "/reports/builder/catalogue" : null);
  const builderList = useCrmQuery<CrmRecord[]>(id === "SA-081" && can("reports.view") ? "/reports/builder?limit=50" : null);
  const schedSummary = useCrmQuery<CrmRecord>(id === "SA-082" && can("reports.view") ? "/reports/schedules/summary" : null);
  const schedules = useCrmQuery<CrmRecord[]>(id === "SA-082" && can("reports.view") ? "/reports/schedules?limit=50" : null);
  const deliveries = useCrmQuery<CrmRecord[]>(id === "SA-082" && can("reports.view") ? "/reports/schedules/deliveries?limit=50" : null);

  const padRow = (vals: string[], len: number): Row =>
    Array.from({ length: len }, (_, i) => vals[i] ?? EMPTY);

  const colsLen = original.main.kind === "register" ? original.main.cols.length : 6;
  let rows: Row[] = original.main.kind === "register" ? original.main.rows : [];
  let kpis = original.kpis;
  let rawItems: CrmRecord[] = [];

  if (id === "SA-071") {
    rawItems = records(drDrills.data);
    rows = rawItems.map((d) => padRow([text(d.drillNo ?? d.id), text(d.scenario ?? d.title), shortDateTime(text(d.scheduledAt ?? d.createdAt, "")), text(d.rtoMinutes ? `${text(d.rtoMinutes)}m` : EMPTY), humanize(text(d.result ?? d.status, ""))], colsLen));
    const r = drReady.data;
    kpis = original.kpis.map((k, i) => ({ ...k, value: i === 0 ? humanize(text(r?.status ?? "Ready", "")) : i === 1 ? count(rawItems.length) : EMPTY }));
  } else if (id === "SA-072") {
    rawItems = records(integrations.data?.items);
    const sum = integrations.data?.summary;
    rows = rawItems.map((it) => padRow([text(it.key ?? it.name), humanize(text(it.status, "")), shortDateTime(text(it.lastSuccessAt, "")), count(it.errorsToday), count(it.retryQueueCount), it.uptime24hPercent != null ? `${text(it.uptime24hPercent)}%` : EMPTY], colsLen));
    kpis = original.kpis.map((k, i) => ({
      ...k,
      value: i === 0 ? count(sum?.total ?? rawItems.length) : i === 1 ? count(sum?.healthy) : i === 2 ? count(sum?.degraded ?? sum?.failing) : i === 3 ? count(records(intRetries.data).length) : i === 4 ? count(sum?.errorsToday) : EMPTY,
    }));
  } else if (id === "SA-073") {
    rawItems = records(audit.data);
    rows = rawItems.map((row) => padRow([text(row.id), text(at(row, "actor.name")), text(row.action), text(row.entityLabel), shortDateTime(text(row.at, "")), EMPTY, EMPTY], colsLen));
    const ai = auditIntegrity.data;
    kpis = original.kpis.map((k, i) => ({ ...k, value: i === 0 ? count(rawItems.length) : i === 1 ? humanize(text(ai?.status ?? "Verified", "")) : EMPTY }));
  } else if (id === "SA-074") {
    rawItems = records(lockdowns.data);
    const ls = lockSummary.data;
    rows = rawItems.map((l) => padRow([text(l.lockdownNo ?? l.id), humanize(text(l.scope, "")), humanize(text(l.restriction, "")), text(l.durationMinutes ? `${text(l.durationMinutes)}m` : EMPTY), humanize(text(l.status, ""))], colsLen));
    kpis = original.kpis.map((k, i) => ({
      ...k,
      value: i === 0 ? humanize(text(ls?.currentMode ?? "NORMAL", "")) : i === 1 ? count(ls?.activeLockdowns) : i === 2 ? count(ls?.pendingApprovals) : i === 3 ? count(ls?.openIncidents) : EMPTY,
    }));
  } else if (id === "SA-075") {
    rawItems = records(settings.data);
    rows = rawItems.map((s) => padRow([text(s.key), text(s.label ?? s.key), text(typeof s.value === "object" ? JSON.stringify(s.value) : s.value), shortDateTime(text(s.updatedAt, "")), humanize(text(s.status ?? "Active", ""))], colsLen));
    kpis = original.kpis.map((k, i) => ({ ...k, value: i === 0 ? count(rawItems.length) : EMPTY }));
  } else if (id === "SA-076") {
    rawItems = records(tickets.data);
    const ts = ticketStats.data;
    rows = rawItems.map((t) => padRow([text(t.ticketNo ?? t.id), text(t.title), humanize(text(t.module, "")), humanize(text(t.severity, "")), text(at(t, "owner.name") ?? "Unassigned"), humanize(text(t.status, ""))], colsLen));
    kpis = original.kpis.map((k, i) => ({
      ...k,
      value: i === 0 ? count(ts?.open ?? rawItems.filter((t) => text(t.status) !== "CLOSED").length) : i === 1 ? count(ts?.overdue) : i === 2 ? count(ts?.unassigned) : i === 3 ? count(ts?.resolvedThisMonth) : EMPTY,
    }));
  } else if (id === "SA-077") {
    rawItems = records(reportCat.data);
    rows = rawItems.map((r) => padRow([text(r.key ?? r.id), text(r.title ?? r.name), humanize(text(r.category ?? "MIS", "")), text(r.schedule ?? "On demand"), humanize(text(r.status ?? "Active", ""))], colsLen));
    kpis = original.kpis.map((k, i) => ({ ...k, value: i === 0 ? count(rawItems.length) : i === 1 ? count(records(dailyRep.data).length) : EMPTY }));
  } else if (id === "SA-078" || id === "SA-079" || id === "SA-080") {
    const src = id === "SA-078" ? impact.data : id === "SA-079" ? centreAnalytics.data : commAnalytics.data;
    rawItems = records(src?.rows ?? src?.items ?? src?.centres ?? src?.channels);
    rows = rawItems.map((r) => padRow([text(r.name ?? r.label ?? r.key ?? r.id), count(r.total ?? r.count ?? r.requests), count(r.completed ?? r.resolved), count(r.pending ?? r.open), humanize(text(r.status ?? "Active", ""))], colsLen));
    kpis = original.kpis.map((k, i) => ({ ...k, value: i === 0 ? count(src?.total ?? rawItems.length) : EMPTY }));
  } else if (id === "SA-081") {
    rawItems = records(builderList.data);
    rows = rawItems.map((b) => padRow([text(b.name ?? b.id), humanize(text(b.source, "")), `v${text(b.revision ?? 1)}`, shortDateTime(text(b.updatedAt, "")), humanize(text(b.status, ""))], colsLen));
    kpis = original.kpis.map((k, i) => ({ ...k, value: i === 0 ? count(rawItems.length) : i === 1 ? count(records(builderCat.data).length) : EMPTY }));
  } else if (id === "SA-082") {
    rawItems = records(schedules.data);
    const ss = schedSummary.data;
    rows = rawItems.map((s) => padRow([text(s.name ?? s.id), text(s.builtinKey ?? s.definitionId), humanize(text(s.frequency, "")), text(s.time ?? "08:00"), humanize(text(s.status, ""))], colsLen));
    kpis = original.kpis.map((k, i) => ({
      ...k,
      value: i === 0 ? count(ss?.total ?? rawItems.length) : i === 1 ? count(ss?.active) : i === 2 ? count(records(deliveries.data).length) : EMPTY,
    }));
  }

  const screen: Screen = {
    ...original,
    kpis,
    main: original.main.kind === "register" ? { ...original.main, rows } : original.main,
    tabViews: original.tabViews.map((v, i) => {
      if (id === "SA-072" && i === 0) return { ...v, rows: records(intRetries.data).map((r) => padRow([text(r.id), text(r.integrationKey), text(r.eventType), count(r.attempts), humanize(text(r.status, ""))], v.cols.length)) };
      if (id === "SA-072" && i === 1) return { ...v, rows: records(intHistory.data).map((h) => padRow([text(h.integrationKey), shortDateTime(text(h.at, "")), humanize(text(h.status, "")), text(h.message)], v.cols.length)) };
      if (id === "SA-081" && i === 0) return { ...v, rows: records(builderCat.data).map((c) => padRow([text(c.source ?? c.key), Array.isArray(c.fields) ? c.fields.join(", ") : text(c.label), text(c.masking ?? "PII masked"), "Excluded"], v.cols.length)) };
      if (id === "SA-082" && i === 0) return { ...v, rows: records(deliveries.data).map((d) => padRow([text(d.id), text(d.scheduleName ?? d.scheduleId), shortDateTime(text(d.deliveredAt ?? d.createdAt, "")), humanize(text(d.linkState ?? d.status, "")), humanize(text(d.status, ""))], v.cols.length)) };
      return { ...v, rows: [] };
    }),
  };

  async function onAction(label: string, selectedIdx: number, formValues?: string[]) {
    if (mutation.busy) return;
    const sel = rawItems[selectedIdx] ?? rawItems[0];
    if (id === "SA-072") {
      if (/check|health/i.test(label) && can("integrations.manage")) {
        await mutation.run("/integrations/check", { method: "POST", body: {} }, "Health check completed.");
        integrations.reload();
        return;
      }
      if (/sync/i.test(label) && sel && can("security.view")) {
        await mutation.run(`/integrations/${text(sel.key)}/sync`, { method: "POST", body: {} }, "Sync triggered.");
        integrations.reload();
        return;
      }
      if (/retry/i.test(label) && sel && can("integrations.manage")) {
        await mutation.run("/integrations/retries", { body: { integrationKey: text(sel.key) } }, "Retry queued.");
        intRetries.reload();
        return;
      }
    }
    if (id === "SA-073" && /verify|seal/i.test(label) && can("audit.view")) {
      const endpoint = /seal/i.test(label) ? "/audit-logs/integrity/seal" : "/audit-logs/integrity/verify";
      await mutation.run(endpoint, { method: "POST", body: {} }, "Audit chain checked.");
      auditIntegrity.reload();
      return;
    }
    if (id === "SA-074") {
      if (/preview/i.test(label) && can("security.manage") && formValues) {
        await mutation.run("/security/lockdowns/preview", { body: { scope: formValues[0] || "MODULE", restriction: formValues[1] || "READ_ONLY", durationMinutes: Number(formValues[3]) || 60, continuityRoute: formValues[4] || "MANUAL_INTAKE" } }, "Impact previewed.");
        return;
      }
      if (/lockdown|request|activate/i.test(label) && can("security.manage")) {
        const password = window.prompt("Confirm your password to request emergency lockdown:")?.trim();
        const note = reason("Lockdown reason (min 5 chars):");
        if (!password || !note) return;
        await mutation.run("/security/lockdowns", { body: { scope: formValues?.[0] || "MODULE", restriction: formValues?.[1] || "READ_ONLY", target: { module: "exports" }, durationMinutes: Number(formValues?.[3]) || 60, continuityRoute: formValues?.[4] || "MANUAL_INTAKE", reason: note, rollbackPlan: "Release after review", password } }, "Lockdown request submitted for second Super Admin approval.");
        lockdowns.reload();
        return;
      }
      if (/release/i.test(label) && sel && can("security.manage")) {
        const note = reason(); if (!note) return;
        await mutation.run(`/security/lockdowns/${sel.id}/release`, { body: { version: sel.version ?? 0, reason: note } }, "Lockdown released.");
        lockdowns.reload();
        return;
      }
    }
    if (id === "SA-075" && sel && can("settings.manage")) {
      const val = window.prompt(`New value for ${text(sel.key)}:`, text(sel.value, ""));
      if (val === null) return;
      await mutation.run(`/settings/${text(sel.key)}`, { method: "PUT", body: { value: val } }, "Setting saved.");
      settings.reload();
      return;
    }
    if (id === "SA-076") {
      if (/create|raise|new/i.test(label)) {
        const title = window.prompt("Ticket title:")?.trim();
        const description = window.prompt("Description:")?.trim();
        if (!title || !description) return;
        await mutation.run("/support/tickets", { body: { module: "GENERAL", title, description, severity: "MEDIUM" } }, "Support ticket created.");
        tickets.reload();
        return;
      }
      if (sel && /resolve/i.test(label)) {
        const rootCause = window.prompt("Root cause:")?.trim();
        if (!rootCause) return;
        await mutation.run(`/support/tickets/${sel.id}/resolve`, { body: { version: sel.version ?? 0, rootCause } }, "Ticket resolved.");
        tickets.reload();
        return;
      }
      if (sel && /verify/i.test(label)) {
        await mutation.run(`/support/tickets/${sel.id}/verify`, { body: { version: sel.version ?? 0, fixed: true } }, "Ticket verified.");
        tickets.reload();
        return;
      }
    }
    if (id === "SA-081" && sel) {
      if (/export/i.test(label) && can("reports.export")) {
        await downloadCrmBlob(`/reports/builder/${sel.id}/export?format=CSV`, `${text(sel.name ?? sel.id)}.csv`, show);
        return;
      }
      if (/run/i.test(label) && can("reports.view")) {
        await mutation.run(`/reports/builder/${sel.id}/run`, { method: "POST", body: {} }, "Report executed.");
        return;
      }
      if (/submit/i.test(label) && can("reports.create")) {
        const note = reason(); if (!note) return;
        await mutation.run(`/reports/builder/${sel.id}/submit`, { body: { version: sel.version ?? 0, reason: note } }, "Report submitted for approval.");
        builderList.reload();
        return;
      }
    }
    if (id === "SA-082") {
      if (/download/i.test(label) && deliveries.data?.[0]) {
        const d = records(deliveries.data)[0];
        await downloadCrmBlob(`/reports/schedules/deliveries/${d.id}/download`, `report-${text(d.id)}.csv`, show);
        return;
      }
      if (sel && /pause|resume/i.test(label) && can("reports.manage")) {
        const note = reason(); if (!note) return;
        const op = /pause/i.test(label) ? "pause" : "resume";
        await mutation.run(`/reports/schedules/${sel.id}/${op}`, { body: { version: sel.version ?? 0, reason: note } }, `Schedule ${op}d.`);
        schedules.reload();
        return;
      }
    }
    if (id === "SA-077" && sel && can("reports.view")) {
      const res = await authorizedRequest<CrmRecord>(`/reports/${text(sel.key ?? sel.id)}`);
      show(`${text(sel.title ?? sel.key)}: ${JSON.stringify(res.data).slice(0, 120)}`);
      return;
    }
    show(`${label} refreshed.`);
  }

  return { screen, setSearch, onAction };
}
