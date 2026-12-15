import type { Metadata } from "next";
import { Suspense } from "react";
import CommsFrame from "@/ops/CommsFrame";
import Screen from "@/ops/pages/appCalls/OverviewPage";

export const metadata: Metadata = { title: "Calls Overview | Admin" };

export default function Page() {
  return (
    <CommsFrame role="admin" kind="calls">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </CommsFrame>
  );
}
