/**
 * Shared logic for creating a guest access with a unique PIN.
 * Used by admin, owner, and resident guest creation APIs.
 */
import {
  createGuestAccess,
  getAllGuestPinHashes,
} from "@/lib/db";
import { hashPin, generatePin, verifyPin } from "@/lib/pin";
import type { GuestAccess } from "@/lib/types";
import { MAX_NAME_LENGTH } from "@/lib/validate";

const MAX_PIN_RETRIES = 10;

export type CreateGuestOptions = {
  createdByResidentId?: string | null;
  apartmentId?: string | null;
  createdByOwnerId?: string | null;
};

export type CreateGuestResult =
  | { guest: GuestAccess; pin: string }
  | { error: string; status: number };

/**
 * Create a guest with a unique 6-digit PIN. Validates name length and expiration date.
 */
export async function createGuestWithUniquePin(
  name: string,
  expiresAt: string,
  options: CreateGuestOptions = {}
): Promise<CreateGuestResult> {
  const guestName = name.trim();
  if (!guestName) {
    return { error: "Name is required", status: 400 };
  }
  if (guestName.length > MAX_NAME_LENGTH) {
    return { error: `Name must be ${MAX_NAME_LENGTH} characters or fewer`, status: 400 };
  }

  const expiresAtDate = new Date(expiresAt);
  if (Number.isNaN(expiresAtDate.getTime())) {
    return { error: "Invalid expiration date", status: 400 };
  }

  const existingHashes = await getAllGuestPinHashes();
  let pin: string | null = null;
  let pinHash: string | null = null;

  for (let i = 0; i < MAX_PIN_RETRIES; i++) {
    const candidate = generatePin(6);
    let isDuplicate = false;
    for (const h of existingHashes) {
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
    return { error: "Could not generate unique PIN; try again", status: 500 };
  }

  const guest = await createGuestAccess(
    guestName,
    pinHash,
    expiresAtDate.toISOString(),
    options.createdByResidentId ?? null,
    options.apartmentId ?? null,
    options.createdByOwnerId ?? null
  );

  return { guest, pin };
}
