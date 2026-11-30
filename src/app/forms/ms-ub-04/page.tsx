import type { Metadata } from "next";
import MsUb04Form from "@/components/forms/MsUb04Form";

export const metadata: Metadata = {
  title: "MS-UB-04 | Cremation Completion and Case Closure",
  description: "Cremation Completion and Case Closure form (MS-UB-04)",
};

export default function MsUb04Page() {
  return <MsUb04Form />;
}
