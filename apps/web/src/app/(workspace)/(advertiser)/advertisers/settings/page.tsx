import { SettingsPage } from "@/components/workspace/settings-page";
import { requireSession } from "@/lib/auth/session";

export default async function AdvertiserSettingsPage() {
  return <SettingsPage user={await requireSession()} />;
}
