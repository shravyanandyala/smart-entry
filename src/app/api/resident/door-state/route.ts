/** GET: Current shared door state (locked | open) and countdown/cooldown. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import { getDoorStateFromLastUnlock } from "@/lib/door";
import { getLastDoorUnlockAt } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await requireResident();
  if ("error" in result) return result.error;

  try {
    const lastAt = await getLastDoorUnlockAt();
    return NextResponse.json(getDoorStateFromLastUnlock(lastAt));
  } catch (error) {
    console.error("GET /api/resident/door-state error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
