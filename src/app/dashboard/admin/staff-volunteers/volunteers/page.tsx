import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/VolunteersPage";

export const metadata: Metadata = { title: "Volunteers | Admin" };

export default function Page() {
  return (
    <OpsFrame role="admin" screen="volunteers">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
