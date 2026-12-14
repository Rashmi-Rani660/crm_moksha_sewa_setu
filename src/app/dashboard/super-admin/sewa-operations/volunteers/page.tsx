import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/VolunteersPage";

export const metadata: Metadata = { title: "Volunteers | Super Admin" };

export default function Page() {
  return (
    <OpsFrame role="super-admin" screen="volunteers">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
