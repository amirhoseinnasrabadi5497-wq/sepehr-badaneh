import { getStoreSettings, listParts } from "@/lib/catalog";
import { AccountClient } from "@/components/AccountClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function AccountPage() {
  const settings = getStoreSettings();
  const parts = listParts({ sort: "bestseller" });
  return <AccountClient settings={settings} allParts={parts} />;
}
