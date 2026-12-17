import type { Metadata } from "next";
import { AdminCmsCategoriesManager } from "@/components/admin/admin-cms-categories-manager";

export const metadata: Metadata = { title: "News Categories - Admin Panel" };

export default function NewsCategoriesPage() {
  return <AdminCmsCategoriesManager resource="news-categories" />;
}
