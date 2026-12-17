import type { Metadata } from "next";
import { AdminCmsCategoriesManager } from "@/components/admin/admin-cms-categories-manager";

export const metadata: Metadata = {
  title: "Portfolio Categories - Admin Panel",
};

export default function PortfolioCategoriesPage() {
  return <AdminCmsCategoriesManager resource="portfolio-categories" />;
}
