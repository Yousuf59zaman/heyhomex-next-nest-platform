import type { Metadata } from "next";
import { termsSections } from "@/components/legal/legal-content";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "Read the terms and conditions for using heyhomex services and platform features.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms and Conditions"
      description="The rules and guidelines for using heyhomex services and platform features."
      effectiveDate="15 July, 2026"
      introduction={[
        "Welcome to heyhomex. These Terms and Conditions explain the rules for using our website, services, property search tools, lifestyle reports, maps, videos, agent features, advertiser features, and related services.",
        "By creating an account or using heyhomex, you agree to these Terms.",
      ]}
      sections={termsSections}
    />
  );
}
