import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/CaseDetailPage";

export const metadata: Metadata = { title: "Case Details | Super Admin" };

export default function Page() {
  return (
    <OpsFrame role="super-admin" screen="cases">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
