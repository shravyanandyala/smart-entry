/** GET: Entry logs for owner's units only. Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import { getEntryLogsForApartments, getOwnerApartmentIds } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const aptIds = await getOwnerApartmentIds(session.user.id);
    const { searchParams } = new URL(request.url);
    const limit = Math.min(Number(searchParams.get("limit")) || 50, 100);
    const offset = Number(searchParams.get("offset")) || 0;

    const entries = await getEntryLogsForApartments(aptIds, limit, offset);
    return NextResponse.json(entries);
  } catch (error) {
    console.error("GET /api/owner/entry-logs error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
