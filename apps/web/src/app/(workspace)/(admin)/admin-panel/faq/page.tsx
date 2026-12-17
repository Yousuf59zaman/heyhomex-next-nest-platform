import type { Metadata } from "next";
import { AdminFaqManager } from "@/components/admin/admin-faq-manager";

export const metadata: Metadata = { title: "FAQ - Admin Panel" };

export default function FaqPage() {
  return <AdminFaqManager />;
}
