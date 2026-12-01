import { slugify } from "@/components/dashboards/shells";
import { screensA } from "./screens/a";
import { screensB } from "./screens/b";
import { screensC } from "./screens/c";
import { screensD } from "./screens/d";
import { screensE } from "./screens/e";
import type { Screen } from "./types";

/**
 * Where each Admin screen lives: sidebar section (menu label) and its URL.
 * The first screen of a section opens at /dashboard/admin/<section>, the
 * others at /dashboard/admin/<section>/<screen>. AD-001 is the dashboard.
 */
const B = "/dashboard/admin";

const placement: Record<string, [section: string, slug?: string]> = {
  "AD-001": ["Dashboard"],
  "AD-002": ["Live Operations"],
  "AD-003": ["Notifications"],
  "AD-004": ["Approvals"],
  "AD-005": ["Work Planner"],
  "AD-006": ["Team Management"],
  "AD-007": ["Team Management", "availability-hrms"],
  "AD-008": ["Requests & Cases"],
  "AD-009": ["Requests & Cases", "create-request"],
  "AD-010": ["Requests & Cases", "verification"],
  "AD-011": ["Requests & Cases", "legacy-requests"],
  "AD-012": ["Requests & Cases", "case-details"],
  "AD-013": ["Tasks & Workflow"],
  "AD-014": ["Tasks & Workflow", "templates"],
  "AD-015": ["Tasks & Workflow", "sla"],
  "AD-016": ["Staff & Volunteers"],
  "AD-017": ["Staff & Volunteers", "volunteers"],
  "AD-018": ["Fleet & Resources"],
  "AD-019": ["Fleet & Resources", "service-network"],
  "AD-020": ["Fleet & Resources", "inventory"],
  "AD-021": ["Communication Hub"],
  "AD-022": ["Communication Hub", "email"],
  "AD-023": ["Communication Hub", "whatsapp"],
  "AD-024": ["Communication Hub", "ai-calling"],
  "AD-025": ["Communication Hub", "chatbot-sms"],
  "AD-026": ["Finance & Donations"],
  "AD-027": ["Finance & Donations", "donations"],
  "AD-028": ["Training & Performance"],
  "AD-029": ["Reports & Knowledge Base"],
  "AD-030": ["Complaints & Support"],
  "AD-031": ["Communication Hub", "legacy-hub"],
  "AD-032": ["Communication Hub", "legacy-email"],
  "AD-033": ["Communication Hub", "legacy-whatsapp"],
  "AD-034": ["Communication Hub", "legacy-inbound-calls"],
  "AD-035": ["Communication Hub", "legacy-outbound-calls"],
  "AD-036": ["Communication Hub", "legacy-ai-operations"],
  "AD-037": ["Communication Hub", "legacy-templates-sms"],
  "AD-038": ["Communication Hub", "legacy-leads"],
  "AD-039": ["Finance & Donations", "legacy-expenses"],
  "AD-040": ["Finance & Donations", "legacy-department-finance"],
  "AD-041": ["Finance & Donations", "legacy-donations"],
  "AD-042": ["Finance & Donations", "legacy-procurement"],
  "AD-043": ["Training & Performance", "legacy-training"],
  "AD-044": ["Training & Performance", "legacy-assessment"],
  "AD-045": ["Training & Performance", "legacy-performance"],
  "AD-046": ["Training & Performance", "legacy-recognition"],
  "AD-047": ["Reports & Knowledge Base", "legacy-reports"],
  "AD-048": ["Complaints & Support", "legacy-complaints"],
  "AD-049": ["Reports & Knowledge Base", "legacy-knowledge-base"],
  "AD-050": ["Complaints & Support", "legacy-settings"],
};

export type PlacedScreen = Screen & { section: string; sectionSlug: string; sub?: string; href: string };

export const adScreens: PlacedScreen[] = [...screensA, ...screensB, ...screensC, ...screensD, ...screensE]
  .sort((a, b) => a.code.localeCompare(b.code))
  .map((s) => {
    const [section, sub] = placement[s.code];
    const sectionSlug = slugify(section);
    const href = s.code === "AD-001" ? B : sub ? `${B}/${sectionSlug}/${sub}` : `${B}/${sectionSlug}`;
    return { ...s, section, sectionSlug, sub, href };
  });

export const screenByCode = (code: string) => adScreens.find((s) => s.code === code);

/** Extra links (top-bar profile / notifications / legacy URLs) that open a screen. */
const extraSections: Record<string, string> = {
  "my-profile": "AD-006",
  notifications: "AD-003",
  "notification-alerts": "AD-003",
  "pending-approvals": "AD-004",
  "daily-work-planner": "AD-005",
  "team-users": "AD-006",
  "user-profile": "AD-006",
  "team-availability": "AD-007",
  "attendance-hrms": "AD-007",
  "task-allocation": "AD-013",
  "ai-operations": "AD-025",
  "finance-approvals": "AD-026",
  "training-quality": "AD-028",
  "knowledge-base-sop": "AD-029",
  "reports-mis": "AD-029",
  "complaints-feedback": "AD-030",
  settings: "AD-030",
};

/** Screen shown at /dashboard/admin/<section>[/<sub>]. */
export function screenAt(section: string, sub?: string) {
  if (!sub && extraSections[section]) return screenByCode(extraSections[section]);
  return adScreens.find((s) => s.code !== "AD-001" && s.sectionSlug === section && s.sub === sub);
}

/** Buttons that open another screen instead of recording an action. */
export const actionTargets: Record<string, string> = {
  "Create request": "AD-009",
  "Convert to request": "AD-009",
  "Create task": "AD-013",
  "Assign task": "AD-013",
  "Review case": "AD-012",
  "Assign team": "AD-011",
  "Open case": "AD-012",
  "View profile": "AD-006",
  "View work history": "AD-006",
  Approvals: "AD-004",
  "Open task list": "AD-013",
  "View task history": "AD-013",
  "View documents": "AD-010",
  "Open communication": "AD-021",
  "Open inbox": "AD-022",
  "Open linked thread": "AD-022",
  "Open ledger": "AD-026",
  "Review closure": "AD-012",
  "View roster": "AD-016",
  "Calendar view": "AD-005",
  "Review approvals": "AD-004",
  "Review dispatch": "AD-018",
  "View availability": "AD-007",
  "Review legal": "AD-010",
  "Shift roster": "AD-007",
  "Open SOS queue": "AD-016",
  "View GPS": "AD-016",
  "View tracking": "AD-016",
  "Review training": "AD-028",
  "Assign training": "AD-028",
  "Assign course": "AD-028",
  "Link training": "AD-028",
  "Nominate recognition": "AD-028",
  "Request access change": "AD-030",
  "Request access": "AD-030",
  "Escalate to AD-004": "AD-004",
};
