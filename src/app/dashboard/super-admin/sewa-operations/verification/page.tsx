import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/VerificationDeskPage";

export const metadata: Metadata = { title: "Verification Desk | Super Admin" };

export default function Page() {
  return (
    <OpsFrame role="super-admin" screen="verification">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
