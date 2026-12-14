import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/RequestsPage";

export const metadata: Metadata = { title: "Sewa Requests | Super Admin" };

export default function Page() {
  return (
    <OpsFrame role="super-admin" screen="requests">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
