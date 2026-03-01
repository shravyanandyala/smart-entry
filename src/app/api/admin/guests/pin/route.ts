/** POST: Regenerate guest PIN. Body: { guestId }. Returns { pin }. Admin only. Ensures PIN is unique among guests. */
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { setGuestPin, getGuestById, getAllGuestPinHashes } from "@/lib/db";
import { hashPin, generatePin, verifyPin } from "@/lib/pin";

const MAX_PIN_RETRIES = 10;

export async function POST(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  const { guestId } = await request.json();
  if (!guestId) {
    return NextResponse.json({ error: "guestId is required" }, { status: 400 });
  }

  const guest = await getGuestById(guestId);
  if (!guest) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  let pin: string | null = null;
  let pinHash: string | null = null;
  const existingHashes = await getAllGuestPinHashes();
  for (let i = 0; i < MAX_PIN_RETRIES; i++) {
    const candidate = generatePin(6);
    let isDuplicate = false;
    for (const h of existingHashes) {
      if (await verifyPin(candidate, h)) { isDuplicate = true; break; }
    }
    if (!isDuplicate) {
      pin = candidate;
      pinHash = await hashPin(candidate);
      break;
    }
  }
  if (!pin || !pinHash) {
    return NextResponse.json(
      { error: "Could not generate unique PIN; try again" },
      { status: 500 }
    );
  }
  await setGuestPin(guestId, pinHash);
  return NextResponse.json({ pin });
}
