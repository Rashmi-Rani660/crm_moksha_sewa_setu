import type { Metadata } from "next";
import { Suspense } from "react";
import OpsFrame from "@/ops/OpsFrame";
import Screen from "@/ops/pages/TasksPage";

export const metadata: Metadata = { title: "Field Tasks | Admin" };

export default function Page() {
  return (
    <OpsFrame role="admin" screen="tasks">
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </OpsFrame>
  );
}
