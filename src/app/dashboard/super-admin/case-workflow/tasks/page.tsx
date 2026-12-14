import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/TasksPage";

export const metadata: Metadata = { title: "Field Tasks | Super Admin" };

export default function Page() {
  return (
    <OpsFrame role="super-admin" screen="tasks">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
