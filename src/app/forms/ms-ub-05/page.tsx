import type { Metadata } from "next";
import MsUb05Form from "@/components/forms/MsUb05Form";

export const metadata: Metadata = {
  title: "MS-UB-05 | Cremation Completion Notice to Authority",
  description: "Cremation Completion Notice to Authority form (MS-UB-05)",
};

export default function MsUb05Page() {
  return <MsUb05Form />;
}
