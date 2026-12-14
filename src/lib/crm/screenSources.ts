/** Only screens backed by implemented CRM modules appear here. Later phases are untouched. */
export type ScreenSource = { base: string; module: string; summary?: string | null; paginated?: boolean; detail?: boolean; rowsKey?: string; search?: boolean; extras?: string[] };
const source = (base: string, module: string, options: Partial<ScreenSource> = {}): ScreenSource => ({ base, module, search: true, ...options });
const request = source("/requests", "requests", { extras: ["/requests/sync"] });
const cases = source("/cases", "cases");
const tasks = source("/tasks", "tasks", { extras: ["/tasks/assignees"] });
const volunteers = source("/volunteers", "volunteers", { extras: ["/volunteers/sync"] });
const fleet = source("/fleet/vehicles", "fleet", { summary: "/fleet/summary", extras: ["/fleet/drivers?limit=100", "/fleet/trips?limit=100"] });
const network = source("/network/partners", "service_network", { summary: "/network/summary" });
const inventory = source("/inventory/stock", "inventory", { summary: "/inventory/summary", detail: false, extras: ["/inventory/material-requests?limit=100", "/inventory/purchase-requests?limit=100", "/inventory/movements?limit=100"] });
const planner = source("/workforce/planner", "planner", { summary: null, paginated: false, search: false, detail: false, extras: ["/workforce/handovers?limit=100"] });
const comms = source("/comms/conversations", "communication", { summary: "/comms/summary", extras: ["/comms/leads?limit=100", "/comms/mailboxes?limit=50"] });
const finance = source("/finance/expenses", "finance", { summary: "/finance/summary", extras: ["/finance/donations?limit=100", "/finance/budgets"] });
const aiRules = source("/ai/rules", "ai_automation", { summary: "/ai/status", paginated: false, search: false, extras: ["/ai/runs?limit=50"] });
const trainingCourses = source("/training/courses", "training", { summary: "/training/summary", extras: ["/training/assignments?limit=100"] });
const kb = source("/knowledge-base", "knowledge_base", { summary: null });
const complaints = source("/complaints", "complaints", { summary: null });
const dailyReports = source("/reports/daily", "reports", { summary: null, detail: false });
const reportCatalogue = source("/reports/catalogue", "reports", { summary: null, paginated: false, detail: false });
const live = source("/live/emergency-queue", "live_operations", { summary: null, paginated: false, search: false, detail: false, rowsKey: "items", extras: ["/live/roster"] });
const sla = source("/sla/monitor", "sla", { summary: null, paginated: false, search: false, detail: false, rowsKey: "items", extras: ["/sla/rules", "/sla/escalations?limit=100"] });
const templates = source("/tasks/templates", "workflows", { summary: null, paginated: false, search: false });
const users = source("/users", "users", { extras: ["/departments?limit=100"] });

export const screenSources: Record<string, ScreenSource> = {
  // Admin screens AD-001 … AD-050, matched to their titles (components/dashboards/admin/screens).
  "AD-001": source("/dashboard", "dashboard", { summary: null, paginated: false, detail: false, search: false }),
  "AD-002": live, "AD-003": source("/notifications", "notifications", { search: true, detail: false }),
  "AD-004": source("/approvals", "approvals", { detail: true }), "AD-005": planner,
  "AD-006": users,
  "AD-007": source("/workforce/team-availability", "attendance", { summary: null, paginated: false, search: false, detail: false, rowsKey: "people", extras: ["/workforce/attendance?limit=100", "/workforce/leave?limit=100"] }),
  "AD-008": request, "AD-009": request, "AD-010": request,
  "AD-011": cases, "AD-012": cases,
  "AD-013": tasks, "AD-014": templates, "AD-015": sla,
  "AD-016": source("/live/roster", "live_operations", { summary: null, paginated: false, search: false, detail: false, rowsKey: "people", extras: ["/tasks?limit=100"] }),
  "AD-017": volunteers,
  "AD-018": fleet, "AD-019": network, "AD-020": inventory,
  "AD-021": comms, "AD-022": comms, "AD-023": comms, "AD-024": comms,
  "AD-025": source("/comms/templates", "communication", { summary: "/comms/summary" }),
  "AD-026": finance,
  "AD-027": source("/finance/donations", "finance", { summary: "/finance/donations/summary" }),
  "AD-028": trainingCourses, "AD-029": dailyReports, "AD-030": complaints,
  "AD-031": comms, "AD-032": comms, "AD-033": comms, "AD-034": comms, "AD-035": comms,
  "AD-036": aiRules,
  "AD-037": source("/comms/templates", "communication", { summary: "/comms/summary" }),
  "AD-038": source("/comms/leads", "communication", { summary: "/comms/summary" }),
  "AD-039": finance, "AD-040": finance,
  "AD-041": source("/finance/donations", "finance", { summary: "/finance/donations/summary" }),
  "AD-042": source("/inventory/purchase-requests", "inventory", { summary: "/inventory/summary" }),
  "AD-043": trainingCourses, "AD-044": trainingCourses,
  "AD-045": source("/performance", "training", { summary: "/training/summary", detail: false, paginated: false, search: false }),
  "AD-046": source("/performance/recognition", "training", { summary: "/training/summary", detail: false }),
  "AD-047": dailyReports, "AD-048": complaints, "AD-049": kb, "AD-050": reportCatalogue,
  "SA-021": source("/live/roster", "live_operations", { summary: null, paginated: false, search: false, detail: false, rowsKey: "people", extras: ["/tasks?limit=100"] }),
  "SA-022": volunteers, "SA-023": fleet, "SA-024": network, "SA-025": inventory,
  "SA-026": comms,
  "SA-027": source("/comms/mailboxes", "communication", { summary: "/comms/summary", extras: ["/comms/conversations?channel=EMAIL&limit=100"] }),
  "SA-028": source("/comms/mailboxes", "communication", { summary: "/comms/summary" }),
  "SA-029": source("/comms/conversations?channel=WHATSAPP", "communication", { summary: "/comms/summary" }),
  "SA-030": source("/comms/conversations?channel=WHATSAPP", "communication", { summary: "/comms/summary" }),
};

export function screenSource(code: string, tab: string): ScreenSource | undefined {
  const config = screenSources[code];
  if (!config) return;
  if (config.module === "fleet") {
    if (/driver/i.test(tab)) return { ...config, base: "/fleet/drivers" };
    if (/trip|dispatch/i.test(tab)) return { ...config, base: "/fleet/trips" };
  }
  if (config.module === "inventory" && code !== "AD-042") {
    if (/material request|issue request/i.test(tab)) return { ...config, base: "/inventory/material-requests", detail: true };
    if (/purchase|procurement/i.test(tab)) return { ...config, base: "/inventory/purchase-requests", detail: true };
    if (/audit|count/i.test(tab)) return { ...config, base: "/inventory/stock-audits", detail: true, search: false };
    if (/movement|issue.*return|ledger/i.test(tab)) return { ...config, base: "/inventory/movements", detail: false, search: false };
    if (/catalogue|items/i.test(tab)) return { ...config, base: "/inventory/items", detail: true };
  }
  return config;
}
