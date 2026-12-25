import { redirect } from "next/navigation";
import { getServerAdminSession } from "@/lib/auth";
import {
  getFinancialReport,
  getStoreSettings,
  listAuditLogs,
  listCars,
  listCustomers,
  listDiscounts,
  listOrders,
  listParts,
} from "@/lib/catalog";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getServerAdminSession();
  if (!session || session.user.role !== "admin") {
    redirect("/admin/login");
  }

  const cars = listCars(true);
  const parts = listParts({ includeInactive: true, sort: "newest" });
  const orders = listOrders(150);
  const discounts = listDiscounts();
  const customers = listCustomers();
  const report = getFinancialReport("monthly");
  const settings = getStoreSettings();
  const auditLogs = listAuditLogs(100);

  return (
    <AdminDashboardClient
      initialUser={session.user}
      initialCsrfToken={session.csrfToken}
      initialCars={cars}
      initialParts={parts}
      initialOrders={orders}
      initialDiscounts={discounts}
      initialCustomers={customers}
      initialReport={report}
      initialSettings={settings}
      initialLogs={auditLogs}
    />
  );
}
