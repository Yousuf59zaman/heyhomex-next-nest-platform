import type { Metadata } from "next";
import { privacySections } from "@/components/legal/legal-content";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Learn how heyhomex collects, uses, shares, and protects user information.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      description="How heyhomex collects, uses, shares, and protects your information."
      effectiveDate="15 July, 2026"
      introduction={[
        "This Privacy Policy explains how heyhomex collects, uses, shares, and protects user information.",
        "By using heyhomex or creating an account, you agree to this Privacy Policy.",
      ]}
      sections={privacySections}
    />
  );
}
