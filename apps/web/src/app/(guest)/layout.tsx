import { redirect } from "next/navigation";
import { GuestHeader } from "@/components/guest/guest-header";
import { dashboardPathForUser } from "@/lib/auth/routes";
import { getSession } from "@/lib/auth/session";

export default async function GuestLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (user) redirect(dashboardPathForUser(user));
  return (
    <div className="min-h-screen bg-[#121a22]">
      <GuestHeader />
      {children}
    </div>
  );
}
