import { SettingsPage } from "@/components/workspace/settings-page";
import { requireSession } from "@/lib/auth/session";

export default async function CitizenSettingsPage() {
  return <SettingsPage user={await requireSession()} />;
}
