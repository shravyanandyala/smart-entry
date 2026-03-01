/** POST: Resident approve/deny visit. Body: { action: "unlock" | "deny" }. Unlock also triggers Shelly. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import { getVisitById, recordDoorUnlock, recordShellySuccess, updateVisitStatus } from "@/lib/db";
import { notifyShellyError } from "@/lib/shelly-notify";
import { unlockDoor } from "@/lib/shelly";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    const { id } = await params;
    const { action } = (await request.json()) as { action: "unlock" | "deny" };

    if (action !== "unlock" && action !== "deny") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const visit = await getVisitById(id);
    if (!visit) {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }

    if (visit.apartment_id !== session.user.apartmentId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    if (visit.status !== "pending") {
      return NextResponse.json(
        { error: "Visit already responded to" },
        { status: 409 }
      );
    }

    let unlockedAt: string | undefined;
    if (action === "deny") {
      await updateVisitStatus(id, "denied", session.user.name ?? undefined);
    } else {
      // action === "unlock": try Shelly first, then update visit only on success
      const at = new Date();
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
      await updateVisitStatus(id, "unlocked", session.user.name ?? undefined);
      unlockedAt = at.toISOString();
    }

    const newStatus = action === "unlock" ? "unlocked" : "denied";

    const body: { success: boolean; status: string; unlockedAt?: string } = {
      success: true,
      status: newStatus,
    };
    if (unlockedAt !== undefined) body.unlockedAt = unlockedAt;
    return NextResponse.json(body);
  } catch (error) {
    console.error("POST /api/resident/visits/[id]/respond error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
