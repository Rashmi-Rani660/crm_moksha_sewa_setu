import type { Metadata } from "next";
import { Suspense } from "react";
import CommsFrame from "@/ops/CommsFrame";
import Screen from "@/ops/pages/appChat/DocumentsPage";

export const metadata: Metadata = { title: "Shared Documents | Admin" };

export default function Page() {
  return (
    <CommsFrame role="admin" kind="chat">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </CommsFrame>
  );
}
