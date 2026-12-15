"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, DashboardCanvas } from "@/components/dashboards/canvas";
import { commsPage, setOpsRole, type CommsKind, type OpsRole } from "@/ops/opsRoutes";

/** The admin's menu entries of "Moksha Sewa Chat" / "Moksha Sewa Calls", same names and order. */
const TABS: Record<CommsKind, { title: string; items: Array<[page: string, label: string]> }> = {
  chat: {
    title: "Moksha Sewa Chat",
    items: [
      ["overview", "Messages Overview"],
      ["conversations", "All Conversations"],
      ["documents", "Shared Documents"],
      ["media", "Media Gallery"],
      ["announcements", "Announcements"],
      ["flags", "Flagged Messages"],
      ["reports", "Monthly Report"],
      ["audit", "Audit Log"],
      ["retention", "File Retention"],
      ["people", "Staff & Volunteers"],
    ],
  },
  calls: {
    title: "Moksha Sewa Calls",
    items: [
      ["overview", "Calls Overview"],
      ["history", "Call History"],
      ["recordings", "Call Recordings"],
      ["people", "Staff & Volunteers"],
    ],
  },
};

/**
 * Frame of the app chat / app calls screens (from the CMS admin): the CRM sidebar + top bar with
 * Communication Hub open, the admin's menu of that section as tabs, and the screen below. They read and
 * change the same chats and calls the staff and volunteer apps use.
 */
export default function CommsFrame({ role, kind, children }: { role: OpsRole; kind: CommsKind; children: ReactNode }) {
  setOpsRole(role);
  const pathname = usePathname();
  const tabs = TABS[kind];
  return (
    <DashboardCanvas role={role} active="communication-hub" scrollable>
      <Box at={[210, 60, 1390, 841]} as="div" fit="fluid" className="ops-scope flex min-w-0 max-lg:w-full flex-col bg-[#f3f6fb] lg:px-[18px] lg:pb-[10px] lg:pt-[10px]">
        <div className="ops-content flex min-w-0 flex-1 flex-col gap-3">
          <nav aria-label={tabs.title} className="flex flex-wrap items-center gap-[4px] rounded-[8px] border border-[#e2e8f0] bg-white px-[8px] py-[6px] shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <span className="mr-[6px] text-[11px] font-bold uppercase tracking-wide text-[#0A2B5E]">{tabs.title}</span>
            {tabs.items.map(([page, label]) => {
              const href = commsPage(kind, page, role);
              const active = page === "overview" ? pathname === href : pathname === href || pathname?.startsWith(`${href}/`);
              return (
                <Link
                  key={page}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-[6px] px-[10px] py-[5px] text-[12px] font-semibold transition ${
                    active ? "bg-[#0A2B5E] text-white" : "text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0A2B5E]"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          {children}
        </div>
      </Box>
    </DashboardCanvas>
  );
}
