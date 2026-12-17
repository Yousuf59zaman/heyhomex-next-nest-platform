import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "HeyHomex — Home Starts Here",
    template: "%s | HeyHomex",
  },
  description:
    "A role-based Hawai'i real-estate experience for kama'aina, military families, investors, agents, advertisers, and administrators.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="bg-[#faf9f8] text-[#121a22] antialiased">{children}</body>
    </html>
  );
}
