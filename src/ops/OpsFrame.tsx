"use client";

import type { ReactNode } from "react";
import { Box, DashboardCanvas } from "@/components/dashboards/canvas";
import { OPS_SECTION, setOpsRole, type OpsRole, type OpsScreen } from "@/ops/opsRoutes";

/**
 * Frame of the app-operations screens: the CRM sidebar + top bar of the given dashboard, and the
 * screen (from the CMS admin) in the content area. These screens run on the shared app data, so a
 * change here reaches the staff app, the volunteer app and the website at once.
 */
export default function OpsFrame({ role, screen, children }: { role: OpsRole; screen: OpsScreen; children: ReactNode }) {
  setOpsRole(role);
  return (
    <DashboardCanvas role={role} active={OPS_SECTION[role][screen].slug} scrollable>
      <Box at={[210, 60, 1390, 841]} as="div" fit="fluid" className="ops-scope flex min-w-0 max-lg:w-full flex-col bg-[#f3f6fb] lg:px-[18px] lg:pb-[10px] lg:pt-[10px]">
        <div className="ops-content flex min-w-0 flex-1 flex-col gap-4">{children}</div>
      </Box>
    </DashboardCanvas>
  );
}
