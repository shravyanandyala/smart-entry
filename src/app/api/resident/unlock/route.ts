/** POST: Trigger door unlock (Shelly). Resident only. Also marks the most recent pending visit as unlocked. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import {
  createEntryLog,
  getVisitsByApartment,
  recordDoorUnlock,
  recordShellySuccess,
  updateVisitStatus,
} from "@/lib/db";
import { notifyShellyError } from "@/lib/shelly-notify";
import { unlockDoor } from "@/lib/shelly";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const result = await requireResident();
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

    const unlockedAt = new Date();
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

    const residentName = session.user.name ?? "Unknown resident";
    await createEntryLog(residentName, "resident", session.user.apartmentId);

    const pending = await getVisitsByApartment(
      session.user.apartmentId,
      "pending",
      50,
      0
    );
    const respondedBy = session.user.name ?? undefined;
    for (const visit of pending) {
      await updateVisitStatus(visit.id, "unlocked", respondedBy);
    }

    return NextResponse.json({
      success: true,
      unlockedAt: unlockedAt.toISOString(),
    });
  } catch (error) {
    console.error("POST /api/resident/unlock error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
