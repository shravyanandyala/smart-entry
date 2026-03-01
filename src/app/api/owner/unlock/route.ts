/** POST: Trigger door unlock. Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import {
  createEntryLog,
  getOwnerApartmentIds,
  recordDoorUnlock,
  recordShellySuccess,
} from "@/lib/db";
import { notifyShellyError } from "@/lib/shelly-notify";
import { unlockDoor } from "@/lib/shelly";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const ip = getClientIp(request);
    const { limited } = rateLimit(`unlock:${ip}`, 10, 60_000);
    if (limited) {
      return NextResponse.json(
        { error: "Too many unlock attempts. Please wait." },
        { status: 429 }
      );
    }

    const unlockResult = await unlockDoor();
    if (!unlockResult.success) {
      await notifyShellyError(unlockResult.error || "Failed to unlock door");
      return NextResponse.json(
        { error: unlockResult.error || "Failed to unlock door" },
        { status: 502 }
      );
    }

    await recordShellySuccess();
    await recordDoorUnlock();
    const ownerName = session.user.name ?? "Owner";
    const aptIds = await getOwnerApartmentIds(session.user.id);
    await createEntryLog(
      ownerName,
      "owner",
      aptIds.length > 0 ? aptIds[0] : undefined
    );

    return NextResponse.json({
      success: true,
      unlockedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("POST /api/owner/unlock error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
