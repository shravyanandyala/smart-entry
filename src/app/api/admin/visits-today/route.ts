/** GET: List visits for "today" in the given timezone. Query: timezone=America/Los_Angeles. Admin only. */
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getVisitsToday } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const timezone = searchParams.get("timezone") ?? "America/Los_Angeles";
    const limit = Math.min(
      Math.max(parseInt(searchParams.get("limit") ?? "20", 10) || 20, 1),
      100
    );
    const visits = await getVisitsToday(limit, timezone);
    return NextResponse.json(visits, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/admin/visits-today error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
