import type { Metadata } from "next";
import { AdminCmsCategoriesManager } from "@/components/admin/admin-cms-categories-manager";

export const metadata: Metadata = {
  title: "Tutorial Categories - Admin Panel",
};

export default function TutorialCategoriesPage() {
  return <AdminCmsCategoriesManager resource="tutorial-categories" />;
}
