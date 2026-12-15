import type { Metadata } from "next";
import { Suspense } from "react";
import CommsFrame from "@/ops/CommsFrame";
import Screen from "@/ops/pages/appChat/RetentionPage";

export const metadata: Metadata = { title: "File Retention | Super Admin" };

export default function Page() {
  return (
    <CommsFrame role="super-admin" kind="chat">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </CommsFrame>
  );
}
