import type { Metadata } from "next";
import { AdminSimpleCmsManager } from "@/components/admin/admin-simple-cms-manager";

export const metadata: Metadata = { title: "Professions - Admin Panel" };

export default function ProfessionsPage() {
  return <AdminSimpleCmsManager resource="professions" />;
}
