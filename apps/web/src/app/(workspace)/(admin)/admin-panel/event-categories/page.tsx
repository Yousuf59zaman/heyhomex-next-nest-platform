import type { Metadata } from "next";
import { AdminCmsCategoriesManager } from "@/components/admin/admin-cms-categories-manager";

export const metadata: Metadata = { title: "Event Categories - Admin Panel" };

export default function EventCategoriesPage() {
  return <AdminCmsCategoriesManager resource="event-categories" />;
}
