import type { Metadata } from "next";
import MsEws01Form from "@/components/forms/MsEws01Form";

export const metadata: Metadata = {
  title: "MS-EWS-01 | EWS Family Sewa Request and Registration",
  description: "EWS Family Sewa Request and Registration form (MS-EWS-01)",
};

export default function MsEws01Page() {
  return <MsEws01Form />;
}
