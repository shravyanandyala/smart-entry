/** GET: Current door state (locked | open) and countdown/cooldown. Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import { getDoorStateFromLastUnlock } from "@/lib/door";
import { getLastDoorUnlockAt } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await requireOwner();
  if ("error" in result) return result.error;

  try {
    const lastAt = await getLastDoorUnlockAt();
    return NextResponse.json(getDoorStateFromLastUnlock(lastAt));
  } catch (error) {
    console.error("GET /api/owner/door-state error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
