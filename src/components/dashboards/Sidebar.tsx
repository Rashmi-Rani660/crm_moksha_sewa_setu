"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, ChevronRight, type LucideIcon } from "lucide-react";
import { isHomeItem, homeHref, sectionHref, slugify } from "@/components/dashboards/shells";
import type { Role } from "@/lib/auth/session";
import SidebarMotto from "@/components/dashboards/SidebarMotto";
import { siteConfig } from "@/lib/config/site";
import { commsPage, opsPage, type OpsRole } from "@/ops/opsRoutes";
import { useOpsMe } from "@/ops/lib/useOpsMe";
import type { OpsMe } from "@/ops/lib/managersApi";
import { MANAGER_TEAM_PAGE } from "@/ops/components/ManagerTeamLive";

/** Entries a case manager does not use (the CRM office's): requests, staff, and the app chat / calls monitor. */
function officeOnlyHrefs(role: Role): Set<string> {
  if (role !== "admin" && role !== "super-admin") return new Set();
  const r: OpsRole = role;
  return new Set([opsPage("requests", r), opsPage("requests/new", r), opsPage("staff", r), commsPage("chat", "overview", r), commsPage("calls", "overview", r)]);
}

/**
 * Rows a case manager keeps (by label): their cases and tasks, chats and calls with the field team, and their
 * own planner / training / reports. The CRM office's rows (approvals, team, staff, fleet, finance …) are hidden.
 */
const MANAGER_ROWS = new Set(["Dashboard", "Notifications", "Work Planner", "Requests & Cases", "Tasks & Workflow", "Communication Hub", "Training & Performance", "Reports & Knowledge Base"]);
/** A case manager's Communication Hub: their own chats and calls with staff and volunteers. */
const MANAGER_COMMS = [{ label: "Team Chat & Calls", href: MANAGER_TEAM_PAGE }];

/** Rows a request verifier keeps (by label), and the request pages they use. */
const VERIFIER_ROWS = new Set(["Dashboard", "Notifications", "Work Planner", "Requests & Cases", "Training & Performance", "Reports & Knowledge Base"]);

function menuFor(specItems: NavItem[], role: Role, me: OpsMe | null): NavItem[] {
  if (role !== "admin" && role !== "super-admin") return specItems;
  const r: OpsRole = role;
  const desk = opsPage("verification", r);
  if (me?.isVerifier) {
    const keep = new Set([desk, opsPage("requests", r)]);
    const rows = specItems
      .filter((i) => VERIFIER_ROWS.has(i.label))
      .map((i) => (i.children ? { ...i, children: i.children.filter((c) => keep.has(c.href)) } : i));
    const pitch = specItems.length > 1 ? specItems[1].y - specItems[0].y : 34;
    return rows.map((i, n) => ({ ...i, y: specItems[0].y + n * pitch, pill: n === 0 ? i.pill : i.pill === "gold" ? undefined : i.pill }));
  }
  // Rows sit on fixed y positions: close the gaps the hidden rows leave.
  const pitch = specItems.length > 1 ? specItems[1].y - specItems[0].y : 34;
  const respace = (rows: NavItem[]) => rows.map((i, n) => ({ ...i, y: specItems[0].y + n * pitch, pill: n === 0 ? i.pill : i.pill === "gold" ? undefined : i.pill }));
  if (me?.isCaseManager && role === "admin") {
    const hidden = officeOnlyHrefs(role);
    hidden.add(desk);
    return respace(
      specItems
        .filter((i) => MANAGER_ROWS.has(i.label))
        .map((i) => (i.label === "Communication Hub" ? { ...i, children: MANAGER_COMMS } : i.children ? { ...i, children: i.children.filter((c) => !hidden.has(c.href)) } : i))
    );
  }
  const hidden = new Set<string>([desk]);
  return specItems.map((i) => (i.children ? { ...i, children: i.children.filter((c) => !hidden.has(c.href)) } : i));
}

export type NavSubItem = {
  label: string;
  href: string;
};

export type NavItem = {
  label: string;
  icon: LucideIcon;
  /** Vertical centre of the row on the design canvas. */
  y: number;
  /** Optional explicit route override. */
  href?: string;
  /** "gold" = current page pill, "blue" = section heading pill. */
  pill?: "gold" | "blue";
  submenu?: boolean;
  /** Indented sub-entry of the row above ("↳ Knowledge Base & SOP"): no icon, smaller text. */
  sub?: boolean;
  /** Optional dropdown subitems. */
  children?: readonly NavSubItem[];
  /** Pill box override (left, width, height). */
  box?: { x: number; w: number; h: number };
};

export type SidebarSpec = {
  width: number;
  /** Text size / icon size / text x of the menu rows. */
  fontSize: number;
  iconSize: number;
  textX: number;
  iconX: number;
  /** Pill box: left, width, height. */
  pill: { x: number; w: number; h: number };
  items: NavItem[];
  /** How far the diya artwork sits below its default place. */
  diyaShift?: number;
  /** Height of a plain (non-pill) row; keep ≤ the row pitch so rows never overlap. */
  rowHeight?: number;
  /** Text size inside a pill (defaults to fontSize + 1.5). */
  pillFontSize?: number;
  /** Text weight / colour inside the gold pill (defaults to white semibold). */
  pillTextClass?: string;
  /** Box / background of the gold pill (defaults to the dashboard gold). */
  goldClass?: string;
  /** Shorter diya block (more menu rows). */
  compactMotto?: boolean;
};

/**
 * Dashboard sidebar: Moksha Sewa emblem + wordmark, menu, diya artwork.
 * Rows sit on the design's measured y positions. On the dashboard the design's
 * gold row is the current page; on a section page that section's row is.
 */
export default function Sidebar({
  spec,
  role,
  active,
  onNavigate,
}: {
  spec: SidebarSpec;
  role: Role;
  /** Slug of the open section; omitted on the dashboard itself. */
  active?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const me = useOpsMe();
  const { width, fontSize, iconSize, textX, iconX, pill, items: specItems, diyaShift = 0, rowHeight = 32, pillFontSize = spec.fontSize + 1.5, pillTextClass, goldClass, compactMotto } = spec;
  // A case manager's menu leaves out the CRM office's entries; a request verifier's is the Verification
  // Desk and a few personal pages; only a verifier sees the Verification Desk.
  const items = menuFor(specItems, role, me);
  // One dropdown open at a time, as an accordion: its entries sit under it and the rows below move down.
  // Until the user picks one, the section of the current page is open (undefined = that default).
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const openLabel =
    picked === undefined
      ? (items.find((i) => i.children && activeChildHref(i.children, pathname)) ?? null)?.label ?? null
      : picked;
  const openIndex = items.findIndex((i) => i.label === openLabel && (i.children?.length ?? 0) > 0);
  const openChildren = openIndex >= 0 ? items[openIndex].children! : [];
  const dropHeight = openChildren.length ? openChildren.length * SUB_ROW + SUB_PAD * 2 : 0;
  return (
    <aside
      style={{ width, minHeight: 901 + dropHeight }}
      className="relative h-full min-h-[901px] shrink-0 overflow-hidden bg-[linear-gradient(180deg,#00173e_0%,#011331_35%,#011230_70%,#021434_100%)] text-white lg:block"
    >
      {/* soft light along the right edge, as in the design */}
      <span className="pointer-events-none absolute inset-y-0 right-0 w-[40px] bg-[linear-gradient(90deg,transparent,rgba(10,40,95,0.35))]" />

      {/* Brand — the same Moksha Sewa logo as the login screen, in its
          white-wordmark version for the dark sidebar. */}
      <div className="absolute inset-x-0 top-0 h-[125px]">
        <Image
          src="/images/moksha-sewa-logo-dark.png"
          alt={siteConfig.brand}
          width={1292}
          height={1090}
          priority
          sizes="120px"
          className="absolute left-1/2 top-[4px] h-[100px] w-auto -translate-x-1/2"
        />
        <p className="absolute inset-x-0 top-[108px] px-[12px] text-center text-[13px] font-medium leading-none tracking-[-0.2px] text-white">
          {siteConfig.initiative}
        </p>
      </div>

      <nav aria-label="Main">
        <ul>
          {items.map((item, index) => {
            const { label, icon: Icon, submenu, box, children, sub } = item;
            const y = item.y + (openIndex >= 0 && index > openIndex ? dropHeight : 0);
            const href = item.href ?? (isHomeItem(item) ? homeHref(role) : sectionHref(role, label));
            const childMatch = Boolean(children?.some((c) => pathname === c.href || pathname?.startsWith(`${c.href}/`)));
            const isOpen = index === openIndex;
            // gold = current page; keep the blue heading pill everywhere
            const slug = slugify(label);
            const pathMatch =
              !isHomeItem(item) &&
              Boolean(
                pathname &&
                  (pathname === href ||
                    (pathname.startsWith(`${href}/`) && !items.some((other) => other.href && pathname === other.href)) ||
                    (slug === "automation-ai" && pathname.startsWith(`/dashboard/${role}/automation-ai`)) ||
                    (slug === "knowledge-base" && pathname.startsWith(`/dashboard/${role}/training-excellence`))),
              );
            const current =
              childMatch ||
              pathMatch ||
              (active
                ? slug === active ||
                  (slug === "automation-ai" && (active === "ai-automation" || active === "automation-ai")) ||
                  (slug === "knowledge-base" && active === "training-excellence")
                : item.pill === "gold");
            const kind = current ? "gold" : item.pill === "blue" ? "blue" : undefined;
            const p = box ?? pill;
            const h = kind ? p.h : rowHeight;
            const isCurrent = kind === "gold";
            return (
              <li key={label} style={{ top: y - h / 2, height: h, left: kind ? p.x : 0, width: kind ? p.w : width }} className={`absolute ${isOpen ? "z-30" : ""}`}>
                {children && children.length > 0 ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setPicked(isOpen ? null : label)}
                      className={`relative flex h-full w-full items-center text-left transition-colors ${isCurrent && pillTextClass ? "text-[#0b0c36]" : ""} ${
                        kind === "gold" && goldClass
                          ? goldClass
                          : kind === "gold"
                          ? "rounded-[9px] border border-[#ffd668]/70 bg-[linear-gradient(90deg,#fdc006_0%,#f2ad0a_45%,#d99a1b_75%,rgba(160,120,40,0.55)_100%)] shadow-[0_2px_8px_rgba(0,0,0,0.25)]"
                          : "hover:bg-white/5"
                      }`}
                    >
                      <Icon
                        strokeWidth={2}
                        style={{ width: iconSize, height: iconSize, left: iconX - (kind ? p.x : 0) - iconSize / 2 }}
                        className="absolute"
                      />
                      <span
                        style={{ left: textX - (kind ? p.x : 0), fontSize: kind ? pillFontSize : fontSize }}
                        className={`absolute whitespace-nowrap pt-px leading-none tracking-[-0.2px] ${
                          isCurrent && pillTextClass ? pillTextClass : kind ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {label}
                      </span>
                      {isOpen ? (
                        <ChevronDown strokeWidth={2.4} className="absolute right-[10px] h-[13px] w-[13px]" />
                      ) : (
                        <ChevronRight strokeWidth={2.4} className="absolute right-[10px] h-[13px] w-[13px]" />
                      )}
                    </button>
                  </>
                ) : (
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`relative flex h-full items-center transition-colors ${isCurrent && pillTextClass ? "text-[#0b0c36]" : ""} ${
                      kind === "gold" && goldClass
                        ? goldClass
                        : kind === "gold"
                        ? "rounded-[9px] border border-[#ffd668]/70 bg-[linear-gradient(90deg,#fdc006_0%,#f2ad0a_45%,#d99a1b_75%,rgba(160,120,40,0.55)_100%)] shadow-[0_2px_8px_rgba(0,0,0,0.25)]"
                        : kind === "blue"
                          ? "rounded-[10px] bg-[linear-gradient(90deg,#28467a,#223d6c)]"
                          : "hover:bg-white/5"
                    }`}
                  >
                    {!sub && (
                      <Icon
                        strokeWidth={2}
                        style={{ width: iconSize, height: iconSize, left: iconX - (kind ? p.x : 0) - iconSize / 2 }}
                        className="absolute"
                      />
                    )}
                    <span
                      style={{ left: (sub ? iconX : textX) - (kind ? p.x : 0), fontSize: (kind ? pillFontSize : fontSize) * (sub ? 0.82 : 1) }}
                      className={`absolute whitespace-nowrap pt-px leading-none tracking-[-0.2px] ${
                        isCurrent && pillTextClass ? pillTextClass : kind ? "font-semibold" : "font-medium"
                      }`}
                    >
                      {sub ? `↳ ${label}` : label}
                    </span>
                    {submenu && (
                      <ChevronRight strokeWidth={2.4} className="absolute right-[10px] h-[12px] w-[12px]" />
                    )}
                  </Link>
                )}
              </li>
            );
          })}
          {openIndex >= 0 && (
            <li
              style={{ top: items[openIndex].y + ROW_HALF + SUB_PAD, height: openChildren.length * SUB_ROW }}
              className="absolute inset-x-0"
            >
              <ul style={{ left: iconX - 1 }} className="absolute inset-y-0 right-[10px] border-l border-white/20">
                {openChildren.map((child) => {
                  const subActive = child.href === activeChildHref(openChildren, pathname);
                  return (
                    <li key={child.href} style={{ height: SUB_ROW }}>
                      <Link
                        href={child.href}
                        onClick={onNavigate}
                        aria-current={subActive ? "page" : undefined}
                        style={{ paddingLeft: textX - iconX - 2, fontSize: fontSize * 0.9 }}
                        className={`relative flex h-full items-center whitespace-nowrap rounded-r-[6px] leading-none tracking-[-0.2px] transition-colors ${
                          subActive
                            ? "bg-white/10 font-semibold text-[#fdc006] before:absolute before:inset-y-[4px] before:left-[-1.5px] before:w-[3px] before:rounded-full before:bg-[#fdc006]"
                            : "font-medium text-white/80 hover:bg-white/5 hover:text-white"
                        }`}
                      >
                        {child.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          )}
        </ul>
      </nav>

      {/* Decorative only: never take clicks from the menu rows it can overlap on short screens. */}
      <div style={{ bottom: -diyaShift }} className="pointer-events-none absolute inset-x-0">
        <SidebarMotto compact={compactMotto} />
      </div>
    </aside>
  );
}

/** Height of one dropdown entry, and the space above and below the entries. */
const SUB_ROW = 27;
const SUB_PAD = 4;
/** Half the height of a menu row (the open row's entries start just under it). */
const ROW_HALF = 13;

/** Href of the dropdown entry the page belongs to: an exact match, else the longest entry the path sits under. */
function activeChildHref(children: readonly NavSubItem[], pathname: string | null): string | undefined {
  if (!pathname) return undefined;
  return children
    .filter((c) => pathname === c.href || pathname.startsWith(`${c.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
