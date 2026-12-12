import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/StaffPage";

export const metadata: Metadata = { title: "Staff Management | Admin" };

export default function Page() {
  return (
    <OpsFrame role="admin" screen="staff">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
