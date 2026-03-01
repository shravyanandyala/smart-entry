/** GET: Entry log for guest codes created by this resident only. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import { getEntryLogsForResidentGuests } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Number(searchParams.get("limit")) || 50, 100);
    const offset = Number(searchParams.get("offset")) || 0;

    const entries = await getEntryLogsForResidentGuests(session.user.id, limit, offset);
    return NextResponse.json(entries);
  } catch (error) {
    console.error("GET /api/resident/guest-activity error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
