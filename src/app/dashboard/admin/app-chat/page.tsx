import type { Metadata } from "next";
import { Suspense } from "react";
import CommsFrame from "@/ops/CommsFrame";
import Screen from "@/ops/pages/appChat/OverviewPage";

export const metadata: Metadata = { title: "Messages Overview | Admin" };

export default function Page() {
  return (
    <CommsFrame role="admin" kind="chat">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </CommsFrame>
  );
}
