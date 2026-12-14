/**
 * Where the operations screens (requests → cases → field tasks, staff, volunteers — the same data the
 * apps and the website use) live in the CRM. They sit inside the existing sidebar sections:
 *   Super Admin: Sewa Operations (requests, staff, volunteers) and Case & Workflow (cases, field tasks)
 *   Admin:       Requests & Cases, Tasks & Workflow, Staff & Volunteers
 * The screens came from the CMS admin and link with admin paths ("/cases/123", "/tasks?case=…");
 * opsHref turns those into the CRM page of the signed-in dashboard. OpsFrame sets the role while rendering.
 */
export type OpsRole = "super-admin" | "admin";

export type OpsScreen = "requests" | "requests/new" | "cases" | "tasks" | "staff" | "volunteers" | "volunteers/new";

const SA = "/dashboard/super-admin";
const AD = "/dashboard/admin";

/** Page of each screen per dashboard. */
const PAGES: Record<OpsRole, Record<OpsScreen, string>> = {
  "super-admin": {
    requests: `${SA}/sewa-operations`,
    "requests/new": `${SA}/sewa-operations/new-request`,
    staff: `${SA}/sewa-operations/staff`,
    volunteers: `${SA}/sewa-operations/volunteers`,
    "volunteers/new": `${SA}/sewa-operations/volunteers/new`,
    cases: `${SA}/case-workflow`,
    tasks: `${SA}/case-workflow/tasks`,
  },
  admin: {
    requests: `${AD}/requests-cases`,
    "requests/new": `${AD}/requests-cases/new-request`,
    cases: `${AD}/requests-cases/cases`,
    tasks: `${AD}/tasks-workflow`,
    staff: `${AD}/staff-volunteers`,
    volunteers: `${AD}/staff-volunteers/volunteers`,
    "volunteers/new": `${AD}/staff-volunteers/volunteers/new`,
  },
};

/** Sidebar section each screen belongs to (its slug opens that section in the sidebar). */
export const OPS_SECTION: Record<OpsRole, Record<OpsScreen, { slug: string; label: string }>> = {
  "super-admin": {
    requests: { slug: "sewa-operations", label: "Sewa Operations" },
    "requests/new": { slug: "sewa-operations", label: "Sewa Operations" },
    staff: { slug: "sewa-operations", label: "Sewa Operations" },
    volunteers: { slug: "sewa-operations", label: "Sewa Operations" },
    "volunteers/new": { slug: "sewa-operations", label: "Sewa Operations" },
    cases: { slug: "case-workflow", label: "Case & Workflow" },
    tasks: { slug: "case-workflow", label: "Case & Workflow" },
  },
  admin: {
    requests: { slug: "requests-cases", label: "Requests & Cases" },
    "requests/new": { slug: "requests-cases", label: "Requests & Cases" },
    cases: { slug: "requests-cases", label: "Requests & Cases" },
    tasks: { slug: "tasks-workflow", label: "Tasks & Workflow" },
    staff: { slug: "staff-volunteers", label: "Staff & Volunteers" },
    volunteers: { slug: "staff-volunteers", label: "Staff & Volunteers" },
    "volunteers/new": { slug: "staff-volunteers", label: "Staff & Volunteers" },
  },
};

/** A case's page is `${CASE_PAGE[role]}/<id>`. */
const CASE_PAGE: Record<OpsRole, string> = {
  "super-admin": `${SA}/case-workflow/cases`,
  admin: `${AD}/requests-cases/cases`,
};

/** Admin-dashboard sections that are the operations screens (their old AD screens are no longer routed). */
export const OPS_SECTIONS: ReadonlySet<string> = new Set(Object.values(OPS_SECTION.admin).map((s) => s.slug));

let role: OpsRole = "super-admin";

export function setOpsRole(next: OpsRole): void {
  role = next;
}

export const opsPage = (screen: OpsScreen, r: OpsRole = role): string => PAGES[r][screen];

/** Breadcrumb label of the section a screen sits in, for the signed-in dashboard. */
export const opsSectionLabel = (screen: OpsScreen): string => OPS_SECTION[role][screen].label;

/** Admin path → CRM page: "/cases/123" → ".../cases/123", "/tasks?case=1" → ".../tasks?case=1". */
export function opsHref(path: string): string {
  const [pathname, query] = path.split("?");
  const parts = pathname.replace(/^\/+|\/+$/g, "").split("/");
  const two = `${parts[0]}/${parts[1] ?? ""}` as OpsScreen;
  let target: string;
  if (two in PAGES[role]) target = PAGES[role][two];
  else if (parts[0] === "cases" && parts[1]) target = `${CASE_PAGE[role]}/${parts.slice(1).join("/")}`;
  else target = PAGES[role][(parts[0] as OpsScreen)] ?? PAGES[role].requests;
  return query ? `${target}?${query}` : target;
}
