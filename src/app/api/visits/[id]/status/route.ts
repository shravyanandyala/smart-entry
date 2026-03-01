/** GET: Visit status (pending | unlocked | denied | expired). Requires short-lived token from visit creation. */
import { NextResponse } from "next/server";
import { getVisitById, expireOldVisits } from "@/lib/db";
import { verifyVisitStatusToken } from "@/lib/visit-status-token";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");

    if (!verifyVisitStatusToken(id, token)) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
    }

    await expireOldVisits();

    const visit = await getVisitById(id);
    if (!visit) {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }

    return NextResponse.json({ status: visit.status });
  } catch (error) {
    console.error("GET /api/visits/[id]/status error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
