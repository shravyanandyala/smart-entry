/**
 * PIN hashing (bcrypt) and optional random PIN generation.
 * Uses bcryptjs for secure, salted hashing resistant to rainbow tables.
 */
import { hash, compare } from "bcryptjs";

const BCRYPT_ROUNDS = 10;

/** Resident PIN must be exactly 6 numeric digits. (Used for resident change-PIN and validation.) */
export function isValidPinFormat(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

/** Strip non-digits from PIN; return 6-digit string or null. Handles Safari autofill/input quirks. */
export function normalizePinToSixDigits(pin: string | undefined): string | null {
  if (pin == null) return null;
  const digits = pin.replace(/\D/g, "");
  return digits.length === 6 ? digits : null;
}

/** Hash a PIN for storage. Returns bcrypt hash string. */
export async function hashPin(pin: string): Promise<string> {
  return hash(pin.trim(), BCRYPT_ROUNDS);
}

/** Verify a plain PIN against a stored bcrypt hash. */
export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  return compare(pin.trim(), storedHash);
}

/** Generate a random 6-digit numeric PIN. Used when admin creates or regenerates resident or guest PINs. */
export function generatePin(length = 6): string {
  const digits = "0123456789";
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => digits[b % 10]).join("");
}
