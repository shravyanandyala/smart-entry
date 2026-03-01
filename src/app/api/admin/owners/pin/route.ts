/** POST: Regenerate owner PIN. Body: { ownerId }. Returns { pin } once. Admin only. Ensures PIN is unique among owners, residents, and guests. */
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  getOwnerById,
  setOwnerPin,
  getAllGuestPinHashes,
  getAllResidentPinHashes,
  getAllOwnerPinHashes,
} from "@/lib/db";
import { hashPin, generatePin, verifyPin } from "@/lib/pin";

const MAX_PIN_RETRIES = 10;

export async function POST(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const { ownerId } = await request.json();

    if (!ownerId) {
      return NextResponse.json(
        { error: "ownerId is required" },
        { status: 400 }
      );
    }

    const owner = await getOwnerById(ownerId);
    if (!owner) {
      return NextResponse.json({ error: "Owner not found" }, { status: 404 });
    }

    const [guestHashes, residentHashes, ownerHashes] = await Promise.all([
      getAllGuestPinHashes(),
      getAllResidentPinHashes(),
      getAllOwnerPinHashes(),
    ]);
    const allHashes = [...guestHashes, ...residentHashes, ...ownerHashes];

    let pin: string | null = null;
    let pinHash: string | null = null;
    for (let i = 0; i < MAX_PIN_RETRIES; i++) {
      const candidate = generatePin(6);
      let isDuplicate = false;
      for (const h of allHashes) {
        if (await verifyPin(candidate, h)) {
          isDuplicate = true;
          break;
        }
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

    await setOwnerPin(ownerId, pinHash);
    return NextResponse.json({ pin });
  } catch (error) {
    console.error("POST /api/admin/owners/pin error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
