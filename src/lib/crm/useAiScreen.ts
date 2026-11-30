"use client";

import { useState } from "react";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, money, reason, records, text, type CrmRecord } from "./data";
import { humanize, shortDateTime } from "@/lib/format";
import type { ScreenSpec } from "@/components/dashboards/super-admin/RegisterScreen";

export function useAiScreen(spec: ScreenSpec, show: (msg: string) => void) {
  const { can } = useCrmAccess();
  const mutation = useCrmMutation(show);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const canView = can("ai_automation.view");

  const status = useCrmQuery<CrmRecord>(canView ? "/ai/status" : null);
  const rules = useCrmQuery<CrmRecord[]>(canView && ["SA-046", "SA-047", "SA-048", "SA-049"].includes(spec.code) ? "/ai/rules?limit=100" : null);
  const runs = useCrmQuery<CrmRecord[]>(canView && ["SA-046", "SA-047"].includes(spec.code) ? "/ai/runs?limit=100" : null);
  const tests = useCrmQuery<CrmRecord[]>(canView && spec.code === "SA-050" ? "/ai/tests?limit=100" : null);

  const st = status.data;
  const ruleRows = records(rules.data);
  const runRows = records(runs.data);
  const testRows = records(tests.data);

  const reloadAll = () => {
    status.reload();
    rules.reload();
    runs.reload();
    tests.reload();
  };

  let wired: ScreenSpec = spec;

  if (spec.code === "SA-046" || spec.code === "SA-047" || spec.code === "SA-048" || spec.code === "SA-049") {
    const activeRules = ruleRows.filter((r) => text(r.status) === "ACTIVE").length;
    const pendingRules = ruleRows.filter((r) => text(r.status) === "PENDING_APPROVAL").length;
    const pausedRules = ruleRows.filter((r) => text(r.status) === "PAUSED").length;
    const sourceRows = spec.code === "SA-046" && runRows.length ? runRows : ruleRows;

    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(ruleRows.length) },
        { ...spec.kpis[1], value: count(activeRules) },
        { ...spec.kpis[2], value: count(pendingRules) },
        { ...spec.kpis[3], value: count(pausedRules) },
        { ...spec.kpis[4], value: st?.usedPaise != null ? money(st.usedPaise) : count(runRows.length) },
        { ...spec.kpis[5], value: st?.budgetPaise != null ? money(st.budgetPaise) : humanize(text(st?.mode ?? "ENABLED", "")) },
      ],
      register: {
        ...spec.register,
        rows: sourceRows.map((r) => [
          text(r.ruleNo ?? r.runNo ?? r.code ?? r.id),
          text(r.name ?? r.title ?? r.trigger),
          humanize(text(r.mode ?? r.category ?? r.trigger, "")),
          text(r.centreName ?? at(r, "centre.name") ?? "All centres"),
          shortDateTime(text(r.updatedAt ?? r.createdAt, "")),
          humanize(text(r.status, "")),
        ]),
      },
    };
  } else if (spec.code === "SA-050") {
    const passed = testRows.filter((t) => text(t.lastResult ?? t.status) === "PASSED").length;
    const failed = testRows.filter((t) => text(t.lastResult ?? t.status) === "FAILED").length;
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: humanize(text(st?.enabled ? "Active" : st?.status ?? "Active", "")) },
        { ...spec.kpis[1], value: count(testRows.length) },
        { ...spec.kpis[2], value: count(passed) },
        { ...spec.kpis[3], value: count(failed) },
        { ...spec.kpis[4], value: st?.budgetPaise != null ? money(st.budgetPaise) : EMPTY },
        { ...spec.kpis[5], value: st?.usedPaise != null ? money(st.usedPaise) : EMPTY },
      ],
      register: {
        ...spec.register,
        rows: testRows.map((t) => [
          text(t.testNo ?? t.code ?? t.id),
          text(t.name ?? t.prompt),
          humanize(text(t.channel ?? t.category ?? "CHAT", "")),
          text(t.expectedOutcome ?? t.expected),
          shortDateTime(text(t.lastRunAt ?? t.updatedAt, "")),
          humanize(text(t.lastResult ?? t.status ?? "PENDING", "")),
        ]),
      },
    };
  }

  async function onAction(action: string) {
    if (mutation.busy) return;
    const selRule = ruleRows[selectedIndex] ?? ruleRows[0];
    if (spec.code === "SA-050") {
      if (/run|test/i.test(action) && can("ai_automation.manage")) {
        await mutation.run("/ai/tests/run", { method: "POST", body: {} }, "AI quality tests executed.");
        reloadAll();
        return;
      }
      if (/create|add/i.test(action) && can("ai_automation.create")) {
        const name = window.prompt("Test name:")?.trim();
        const prompt = window.prompt("Test prompt:")?.trim();
        if (!name || !prompt) return;
        await mutation.run("/ai/tests", { body: { name, prompt } }, "AI quality test created.");
        reloadAll();
        return;
      }
    }
    if (selRule) {
      if (/pause/i.test(action) && can("ai_automation.manage")) {
        const note = reason(); if (!note) return;
        await mutation.run(`/ai/rules/${selRule.id}/pause`, { body: { version: selRule.version ?? 0, reason: note } }, "Rule paused.");
        reloadAll();
        return;
      }
      if (/resume/i.test(action) && can("ai_automation.manage")) {
        const note = reason(); if (!note) return;
        await mutation.run(`/ai/rules/${selRule.id}/resume`, { body: { version: selRule.version ?? 0, reason: note } }, "Rule resumed.");
        reloadAll();
        return;
      }
      if (/submit|approve/i.test(action) && can("ai_automation.edit")) {
        await mutation.run(`/ai/rules/${selRule.id}/submit`, { body: { version: selRule.version ?? 0 } }, "Rule submitted for approval.");
        reloadAll();
        return;
      }
    }
    if (/create|new|add/i.test(action) && can("ai_automation.create")) {
      const name = window.prompt("Automation rule name:")?.trim();
      const trigger = window.prompt("Trigger key (e.g. REQUEST_CREATED):")?.trim();
      if (!name || !trigger) return;
      await mutation.run("/ai/rules", { body: { name, trigger } }, "Automation rule draft created.");
      reloadAll();
      return;
    }
    show(`${action} refreshed.`);
    reloadAll();
  }

  return { wired, selectedIndex, setSelectedIndex, onAction };
}
