import Link from "next/link";
import { Card } from "@/components/Card";
import { DoorHealthBox } from "@/components/DoorHealthBox";
import { getApartmentsWithResidents } from "@/lib/db";
import { VisitsTodaySection } from "./VisitsTodaySection";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const apartments = await getApartmentsWithResidents();

  return (
    <div className="space-y-8">
      <h1 className="text-xl font-semibold text-white">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DoorHealthBox apiUrl="/api/admin/door-health" />
        <Card>
          <p className="text-sm text-zinc-500">Total Apartments</p>
          <p className="mt-1 text-2xl font-semibold text-white">
            {apartments.length}
          </p>
          <Link
            href="/admin/apartments"
            className="mt-3 inline-block text-sm text-zinc-400 transition-colors hover:text-white"
          >
            Manage &rarr;
          </Link>
        </Card>
        <Card>
          <p className="text-sm text-zinc-500">Total Residents</p>
          <p className="mt-1 text-2xl font-semibold text-white">
            {apartments.reduce((sum, a) => sum + a.residents.length, 0)}
          </p>
          <Link
            href="/admin/apartments"
            className="mt-3 inline-block text-sm text-zinc-400 transition-colors hover:text-white"
          >
            Manage &rarr;
          </Link>
        </Card>
        <VisitsTodaySection />
      </div>
    </div>
  );
}
