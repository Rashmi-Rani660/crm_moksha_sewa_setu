import type { Metadata } from "next";
import { Suspense } from "react";
import CommsFrame from "@/ops/CommsFrame";
import Screen from "@/ops/pages/appCalls/PeoplePage";

export const metadata: Metadata = { title: "Staff & Volunteers | Super Admin" };

export default function Page() {
  return (
    <CommsFrame role="super-admin" kind="calls">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </CommsFrame>
  );
}
