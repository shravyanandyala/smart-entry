/** GET: Resident's visits and pushEnabled flag. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import {
  getEntryLogs,
  getVisitsByApartment,
  getPushSubscriptionsByResidentId,
} from "@/lib/db";

export async function GET() {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    const residentId = session.user.id;
    const [visits, pushSubs, entryLogs] = await Promise.all([
      getVisitsByApartment(session.user.apartmentId, undefined, 50, 0),
      residentId ? getPushSubscriptionsByResidentId(residentId) : Promise.resolve([]),
      getEntryLogs(session.user.apartmentId, 50, 0),
    ]);

    return NextResponse.json({
      visits,
      pushEnabled: pushSubs.length > 0,
      entryLogs,
    });
  } catch (error) {
    console.error("GET /api/resident/visits error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
