import type { Metadata } from "next";
import { AdminLanguagesManager } from "@/components/admin/admin-languages-manager";

export const metadata: Metadata = { title: "Languages - Admin Panel" };

export default function LanguagesPage() {
  return <AdminLanguagesManager />;
}
