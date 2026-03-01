/** POST: Trigger door unlock (Shelly). Guest only; expiry checked. Notifies resident if guest was created by them. */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { createEntryLog, getGuestById, getPushSubscriptionsByOwnerId, getPushSubscriptionsByResidentId, recordDoorUnlock, recordShellySuccess } from "@/lib/db";
import { sendGuestUnlockNotification } from "@/lib/push";
import { notifyShellyError } from "@/lib/shelly-notify";
import { unlockDoor } from "@/lib/shelly";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const session = await auth();
  if (!session || session.user?.role !== "guest") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = getClientIp(request);
  const { limited } = rateLimit(`unlock:${ip}`, 10, 60_000);
  if (limited) {
    return NextResponse.json(
      { error: "Too many unlock attempts. Please wait." },
      { status: 429 }
    );
  }

  const guest = await getGuestById(session.user.id!);
  if (!guest || new Date(guest.expires_at) < new Date()) {
    return NextResponse.json(
      { error: "Your access has expired" },
      { status: 403 }
    );
  }

  const unlockedAt = new Date();
  const result = await unlockDoor();
  if (!result.success) {
    await notifyShellyError(result.error || "Failed to unlock");
    return NextResponse.json(
      { error: result.error || "Failed to unlock" },
      { status: 502 }
    );
  }

  await recordShellySuccess();
  await recordDoorUnlock();
  await createEntryLog(guest.name, "guest", undefined, guest.id);

  if (guest.created_by_resident_id) {
    const subs = await getPushSubscriptionsByResidentId(guest.created_by_resident_id);
    const title = "Guest opened the door";
    const body = `${guest.name} used their code to open the door.`;
    for (const sub of subs) {
      await sendGuestUnlockNotification(sub, {
        type: "guest_unlock",
        guestName: guest.name,
        title,
        body,
      });
    }
  }
  if (guest.created_by_owner_id) {
    const subs = await getPushSubscriptionsByOwnerId(guest.created_by_owner_id);
    const title = "Guest opened the door";
    const body = `${guest.name} used their code to open the door.`;
    for (const sub of subs) {
      await sendGuestUnlockNotification(sub, {
        type: "guest_unlock",
        guestName: guest.name,
        title,
        body,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    unlockedAt: unlockedAt.toISOString(),
  });
}
