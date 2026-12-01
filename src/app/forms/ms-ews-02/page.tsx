import type { Metadata } from "next";
import MsEws02Form from "@/components/forms/MsEws02Form";

export const metadata: Metadata = {
  title: "MS-EWS-02 | EWS Eligibility Verification & Family Consent",
  description: "EWS Eligibility and Representative Verification & Family Consent for Cremation (MS-EWS-02)",
};

export default function MsEws02Page() {
  return <MsEws02Form />;
}
