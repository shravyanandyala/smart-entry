/** GET: Current shared door state (locked | open) and countdown/cooldown. Guest only. */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDoorStateFromLastUnlock } from "@/lib/door";
import { getLastDoorUnlockAt } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session || session.user?.role !== "guest") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const lastAt = await getLastDoorUnlockAt();
    return NextResponse.json(getDoorStateFromLastUnlock(lastAt));
  } catch (error) {
    console.error("GET /api/guest/door-state error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
