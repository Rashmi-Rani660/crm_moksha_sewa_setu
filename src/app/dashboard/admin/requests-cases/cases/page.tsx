import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/CasesPage";

export const metadata: Metadata = { title: "Cases | Admin" };

export default function Page() {
  return (
    <OpsFrame role="admin" screen="cases">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
