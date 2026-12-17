import type { Metadata } from "next";
import { AdminSimpleCmsManager } from "@/components/admin/admin-simple-cms-manager";

export const metadata: Metadata = { title: "Tags - Admin Panel" };

export default function TagsPage() {
  return <AdminSimpleCmsManager resource="tags" />;
}
