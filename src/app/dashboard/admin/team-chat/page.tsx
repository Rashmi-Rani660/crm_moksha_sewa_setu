import type { Metadata } from "next";
import { Suspense } from "react";
import TeamFrame from "@/ops/TeamFrame";
import Screen from "@/ops/pages/ManagerTeamChatPage";

export const metadata: Metadata = { title: "Team Chat & Calls | Case Manager" };

export default function Page() {
  return (
    <TeamFrame>
      <Suspense fallback={null}>
        <Screen />
      </Suspense>
    </TeamFrame>
  );
}
