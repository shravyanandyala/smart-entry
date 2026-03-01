/**
 * Shared door/unlock constants and helpers.
 * Single source of truth for relay timing and door state derivation.
 */

export const UNLOCK_DURATION_SEC = 5;
export const COOLDOWN_DURATION_SEC = 10;

export type DoorStateValue = "locked" | "open";

export interface DoorStateResponse {
  state: DoorStateValue;
  countdown: number;
  cooldown: number;
  /** ISO timestamp of last unlock, or null when locked with no recent unlock */
  unlockedAt: string | null;
}

/**
 * Compute API door state from last unlock timestamp (for GET door-state routes).
 */
export function getDoorStateFromLastUnlock(
  lastAt: Date | null
): DoorStateResponse {
  if (!lastAt) {
    return { state: "locked", countdown: 0, cooldown: 0, unlockedAt: null };
  }

  const now = new Date();
  const elapsedSec = (now.getTime() - lastAt.getTime()) / 1000;

  if (elapsedSec < UNLOCK_DURATION_SEC) {
    const countdown = Math.ceil(UNLOCK_DURATION_SEC - elapsedSec);
    return {
      state: "open",
      countdown: Math.max(0, countdown),
      cooldown: 0,
      unlockedAt: lastAt.toISOString(),
    };
  }

  if (elapsedSec < UNLOCK_DURATION_SEC + COOLDOWN_DURATION_SEC) {
    const cooldown = Math.ceil(
      UNLOCK_DURATION_SEC + COOLDOWN_DURATION_SEC - elapsedSec
    );
    return {
      state: "locked",
      countdown: 0,
      cooldown: Math.max(0, cooldown),
      unlockedAt: lastAt.toISOString(),
    };
  }

  return { state: "locked", countdown: 0, cooldown: 0, unlockedAt: null };
}

/** UI state for open/unlock flow (matches useDoorState). */
export type OpenDoorState = "locked" | "unlocking" | "open";

export interface ApplyUnlockSuccessSetters {
  setLocalDisplayStart: (t: number) => void;
  setUnlockedAt: (t: number | null) => void;
  setDoorState: (s: OpenDoorState) => void;
  setCooldown: (n: number) => void;
}

/**
 * Apply successful unlock response to UI state. Use after unlock API returns success.
 * Uses client time (Date.now()) for both display and hook so the open→locked transition
 * and cooldown happen when the ring finishes; avoids server clock skew hiding cooldown.
 */
export function applyUnlockSuccess(
  _data: { unlockedAt?: string },
  setters: ApplyUnlockSuccessSetters
): void {
  const now = Date.now();
  setters.setLocalDisplayStart(now);
  setters.setUnlockedAt(now);
  setters.setDoorState("open");
  setters.setCooldown(0);
}

/**
 * Value for UnlockDoor displayUnlockAt prop: local start when we just unlocked, else server time when open from sync.
 */
export function getDisplayUnlockAt(
  doorState: string,
  localDisplayStart: number | null,
  unlockedAt: number | null
): number | undefined {
  if (doorState !== "open") return undefined;
  const t = localDisplayStart ?? unlockedAt ?? undefined;
  return t ?? undefined;
}
