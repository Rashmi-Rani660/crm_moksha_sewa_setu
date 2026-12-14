import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/StaffPage";

export const metadata: Metadata = { title: "Staff Management | Super Admin" };

export default function Page() {
  return (
    <OpsFrame role="super-admin" screen="staff">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
