import type { Metadata } from "next";
import { AdminSimpleCmsManager } from "@/components/admin/admin-simple-cms-manager";

export const metadata: Metadata = { title: "Years - Admin Panel" };

export default function YearsPage() {
  return <AdminSimpleCmsManager resource="years" />;
}
