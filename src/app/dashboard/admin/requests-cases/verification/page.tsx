import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/VerificationDeskPage";

export const metadata: Metadata = { title: "Verification Desk | Admin" };

export default function Page() {
  return (
    <OpsFrame role="admin" screen="verification">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
