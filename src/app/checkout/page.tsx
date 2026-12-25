import { getStoreSettings } from "@/lib/catalog";
import { CheckoutClient } from "@/components/CheckoutClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function CheckoutPage() {
  const settings = getStoreSettings();
  return <CheckoutClient settings={settings} />;
}
