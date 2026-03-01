/** GET: Entry log for guest codes created by this owner only. Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import { getEntryLogsForOwnerGuests } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Number(searchParams.get("limit")) || 50, 100);
    const offset = Number(searchParams.get("offset")) || 0;

    const entries = await getEntryLogsForOwnerGuests(session.user.id, limit, offset);
    return NextResponse.json(entries);
  } catch (error) {
    console.error("GET /api/owner/guest-activity error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
