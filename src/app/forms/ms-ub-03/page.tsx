import type { Metadata } from "next";
import MsUb03Form from "@/components/forms/MsUb03Form";

export const metadata: Metadata = {
  title: "MS-UB-03 | Body Handover and Transport Record",
  description: "Body Handover and Transport Record form (MS-UB-03)",
};

export default function MsUb03Page() {
  return <MsUb03Form />;
}
