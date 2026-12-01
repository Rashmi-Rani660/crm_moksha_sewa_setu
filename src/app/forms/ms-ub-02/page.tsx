import type { Metadata } from "next";
import MsUb02Form from "@/components/forms/MsUb02Form";

export const metadata: Metadata = {
  title: "MS-UB-02 | Unclaimed Body Verification and Authority Clearance",
  description: "Unclaimed Body Verification and Authority Clearance form (MS-UB-02)",
};

export default function MsUb02Page() {
  return <MsUb02Form />;
}
