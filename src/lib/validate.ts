/** Shared validation helpers for API routes. */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(id: string | undefined | null): boolean {
  return typeof id === "string" && UUID_REGEX.test(id.trim());
}

export const MAX_NAME_LENGTH = 200;
export const MAX_PHONE_LENGTH = 50;

export function truncateName(name: string): string {
  return name.trim().slice(0, MAX_NAME_LENGTH);
}

export function truncatePhone(phone: string): string {
  return phone.trim().slice(0, MAX_PHONE_LENGTH);
}
