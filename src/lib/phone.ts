/**
 * US phone number formatting: (XXX) XXX-XXXX
 */

/** Strip to digits only (for storage/API). */
export function parsePhone(value: string): string {
  return (value ?? "").replace(/\D/g, "");
}

/** Format as (XXX) XXX-XXXX; input can be digits or partial. Max 10 digits. */
export function formatPhone(value: string): string {
  const digits = parsePhone(value).slice(0, 10);
  if (digits.length <= 3) return digits.length ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/** Apply formatting on change: pass through raw value, set state to formatted digits (display). */
export function formatPhoneInput(raw: string): string {
  const digits = parsePhone(raw).slice(0, 10);
  return formatPhone(digits);
}
