/** GET: List visits with optional apartmentId/status. Admin only. */
import { NextResponse } from "next/server";
import {
  getVisitsByApartment,
  getApartmentsWithResidents,
} from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const apartmentId = searchParams.get("apartmentId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const limit = parseInt(searchParams.get("limit") ?? "50", 10);
    const offset = parseInt(searchParams.get("offset") ?? "0", 10);

    const [visits, apartments] = await Promise.all([
      getVisitsByApartment(apartmentId, status, limit, offset),
      getApartmentsWithResidents(),
    ]);

    return NextResponse.json(
      { visits, apartments },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/admin/visits error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
