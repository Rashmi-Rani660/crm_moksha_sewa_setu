import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/RequestsPage";

export const metadata: Metadata = { title: "Sewa Requests | Admin" };

export default function Page() {
  return (
    <OpsFrame role="admin" screen="requests">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
