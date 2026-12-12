import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/NewRequestPage";

export const metadata: Metadata = { title: "Add New Request | Super Admin" };

export default function Page() {
  return (
    <OpsFrame role="super-admin" screen="requests/new">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
