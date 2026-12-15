"use client";

import type { ReactNode } from "react";
import { Box, DashboardCanvas } from "@/components/dashboards/canvas";
import { setOpsRole } from "@/ops/opsRoutes";

/** Frame of a case manager's Team Chat & Calls page: the admin dashboard with Communication Hub open. */
export default function TeamFrame({ children }: { children: ReactNode }) {
  setOpsRole("admin");
  return (
    <DashboardCanvas role="admin" active="communication-hub" scrollable>
      <Box at={[210, 60, 1390, 841]} as="div" fit="fluid" className="ops-scope flex min-w-0 max-lg:w-full flex-col bg-[#f3f6fb] lg:px-[18px] lg:pb-[10px] lg:pt-[10px]">
        <div className="ops-content flex min-w-0 flex-1 flex-col">{children}</div>
      </Box>
    </DashboardCanvas>
  );
}
