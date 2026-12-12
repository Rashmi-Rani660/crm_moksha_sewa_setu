import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/NewVolunteerPage";

export const metadata: Metadata = { title: "Add New Volunteer | Super Admin" };

export default function Page() {
  return (
    <OpsFrame role="super-admin" screen="volunteers/new">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
