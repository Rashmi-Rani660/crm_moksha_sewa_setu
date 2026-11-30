import type { Metadata } from "next";
import MsUb01Form from "@/components/forms/MsUb01Form";

export const metadata: Metadata = {
  title: "MS-UB-01 | Unclaimed Body Sewa Request and Registration",
  description: "Unclaimed Body Sewa Request and Registration form (MS-UB-01)",
};

export default function MsUb01Page() {
  return <MsUb01Form />;
}
