/** GET: List apartments owned by this owner (with residents). Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import { getApartmentsByOwnerId } from "@/lib/db";

export async function GET() {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const apartments = await getApartmentsByOwnerId(session.user.id);
    return NextResponse.json(apartments);
  } catch (error) {
    console.error("GET /api/owner/apartments error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
