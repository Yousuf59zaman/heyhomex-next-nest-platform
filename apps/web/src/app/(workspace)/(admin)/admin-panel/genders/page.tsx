import type { Metadata } from "next";
import { AdminSimpleCmsManager } from "@/components/admin/admin-simple-cms-manager";

export const metadata: Metadata = { title: "Genders - Admin Panel" };

export default function GendersPage() {
  return <AdminSimpleCmsManager resource="genders" />;
}
