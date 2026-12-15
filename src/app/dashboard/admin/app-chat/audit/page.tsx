import type { Metadata } from "next";
import { Suspense } from "react";
import CommsFrame from "@/ops/CommsFrame";
import Screen from "@/ops/pages/appChat/AuditPage";

export const metadata: Metadata = { title: "Audit Log | Admin" };

export default function Page() {
  return (
    <CommsFrame role="admin" kind="chat">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </CommsFrame>
  );
}
