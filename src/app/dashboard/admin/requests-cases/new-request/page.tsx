import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/NewRequestPage";

export const metadata: Metadata = { title: "Add New Request | Admin" };

export default function Page() {
  return (
    <OpsFrame role="admin" screen="requests/new">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
