import type { Metadata } from "next";
import { AdminFaqCategoriesManager } from "@/components/admin/admin-faq-categories-manager";

export const metadata: Metadata = { title: "FAQ Categories - Admin Panel" };

export default function FaqCategoriesPage() {
  return <AdminFaqCategoriesManager />;
}
