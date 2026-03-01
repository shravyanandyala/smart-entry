"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  COOLDOWN_DURATION_SEC,
  UNLOCK_DURATION_SEC,
} from "@/lib/door";

export type DoorState = "locked" | "unlocking" | "open";

export interface UseDoorStateReturn {
  doorState: DoorState;
  countdown: number;
  cooldown: number;
  unlockedAt: number | null;
  setDoorState: React.Dispatch<React.SetStateAction<DoorState>>;
  setCountdown: React.Dispatch<React.SetStateAction<number>>;
  setCooldown: React.Dispatch<React.SetStateAction<number>>;
  setUnlockedAt: React.Dispatch<React.SetStateAction<number | null>>;
  fetchDoorState: () => Promise<void>;
  /** Call after a successful local unlock so a stale poll doesn't overwrite to locked. */
  ignorePollsForMs: (ms: number) => void;
}

export interface UseDoorStateOptions {
  /** Called when door-state API returns 401 (e.g. session is wrong role). Use to sign out and redirect. */
  onUnauthorized?: () => void;
}

/**
 * Shared door state, timer, and polling for resident and guest dashboards.
 * Server derives state only from lastAt: "open" until UNLOCK_DURATION_SEC, then "locked".
 * Cooldown is client-only; polling never writes cooldown. Use unlockedAt as session id:
 * while in cooldown, ignore poll "open" when server unlockedAt === lastUnlockSessionRef.
 */
export function useDoorState(
  doorStateUrl: string,
  options?: UseDoorStateOptions
): UseDoorStateReturn {
  const { onUnauthorized } = options ?? {};
  const [doorState, setDoorState] = useState<DoorState>("locked");
  const [countdown, setCountdown] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [unlockedAt, setUnlockedAt] = useState<number | null>(null);

  const doorStateRef = useRef(doorState);
  const unlockedAtRef = useRef(unlockedAt);
  const cooldownRef = useRef(cooldown);
  const weOwnCooldownRef = useRef(false);
  /** Most recent unlock session (timestamp); kept even after unlockedAt is cleared so we can ignore stale server "open". */
  const lastUnlockSessionRef = useRef<number | null>(null);
  /** Ignore poll results until this time (ms); set when we transition to locked so refs can catch up. */
  const ignorePollUntilRef = useRef(0);

  useEffect(() => {
    doorStateRef.current = doorState;
    unlockedAtRef.current = unlockedAt;
    cooldownRef.current = cooldown;
    if (unlockedAt != null) lastUnlockSessionRef.current = unlockedAt;
  }, [doorState, unlockedAt, cooldown]);

  const fetchDoorState = useCallback(async () => {
    if (Date.now() < ignorePollUntilRef.current) return;
    try {
      const res = await fetch(doorStateUrl, {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) {
        if (res.status === 401) onUnauthorized?.();
        return;
      }
      const data = await res.json();
      const serverState = data.state;
      const serverCountdown = data.countdown ?? 0;
      const serverUnlockedAt = data.unlockedAt
        ? Date.parse(data.unlockedAt)
        : null;

      const weOwnOpenState =
        doorStateRef.current === "open" && unlockedAtRef.current != null;
      // Use only the ref: state refs (doorState, cooldown) lag one render, so a poll
      // that completes right after we transition to locked would otherwise see old refs
      // and fall through to else, overwriting with server "open".
      const weOwnCooldown = weOwnCooldownRef.current;

      if (weOwnOpenState) {
        if (serverState === "locked") {
          weOwnCooldownRef.current = true;
          ignorePollUntilRef.current = Date.now() + 2000;
          setDoorState("locked");
          setCountdown(0);
          setCooldown(COOLDOWN_DURATION_SEC);
          setUnlockedAt(null);
          // do NOT clear lastUnlockSessionRef
        }
      } else if (weOwnCooldown) {
        if (serverState === "open" && serverUnlockedAt != null) {
          if (lastUnlockSessionRef.current === serverUnlockedAt) return;
          weOwnCooldownRef.current = false;
          setDoorState("open");
          setUnlockedAt(serverUnlockedAt);
          lastUnlockSessionRef.current = serverUnlockedAt;
          setCountdown(serverCountdown);
          setCooldown(0);
        }
        return;
      } else {
        if (
          serverState === "open" &&
          serverUnlockedAt != null &&
          unlockedAtRef.current != null &&
          Math.abs(unlockedAtRef.current - serverUnlockedAt) < 2000
        ) {
          return;
        }
        // Never apply stale "open" (same session we already expired) — avoids flicker and preserves cooldown
        if (
          serverState === "open" &&
          serverUnlockedAt != null &&
          lastUnlockSessionRef.current === serverUnlockedAt
        ) {
          return;
        }
        setDoorState(serverState);
        // Cooldown is client-only; never overwrite from server.
        if (serverState === "open" && serverUnlockedAt != null) {
          setUnlockedAt(serverUnlockedAt);
          lastUnlockSessionRef.current = serverUnlockedAt;
        } else if (serverState === "locked") {
          setUnlockedAt(null);
        }
        if (serverState !== "open") setCountdown(0);
        weOwnCooldownRef.current = false;
      }
    } catch {
      // ignore
    }
  }, [doorStateUrl, onUnauthorized]);

  const runDoorTimer =
    (doorState === "open" && unlockedAt != null) ||
    (doorState === "locked" && cooldown > 0);

  useEffect(() => {
    if (!runDoorTimer) return;

    const tick = () => {
      const currentDoor = doorStateRef.current;
      const currentUnlockedAt = unlockedAtRef.current;
      const currentCooldown = cooldownRef.current;

      if (currentDoor === "open" && currentUnlockedAt != null) {
        const elapsed = (Date.now() - currentUnlockedAt) / 1000;
        if (!Number.isFinite(elapsed) || elapsed < 0) {
          weOwnCooldownRef.current = true;
          ignorePollUntilRef.current = Date.now() + 2000;
          setDoorState("locked");
          setCooldown(COOLDOWN_DURATION_SEC);
          setUnlockedAt(null);
          setCountdown(0);
          return;
        }
        const remaining = Math.max(0, Math.ceil(UNLOCK_DURATION_SEC - elapsed));
        setCountdown(remaining);

        if (remaining <= 0 || elapsed >= UNLOCK_DURATION_SEC) {
          weOwnCooldownRef.current = true;
          ignorePollUntilRef.current = Date.now() + 2000;
          setDoorState("locked");
          setCooldown(COOLDOWN_DURATION_SEC);
          setUnlockedAt(null);
          setCountdown(0);
          // do NOT clear lastUnlockSessionRef
        }
      } else if (currentDoor === "locked" && currentCooldown > 0) {
        setCooldown((c) => {
          const next = c > 0 ? c - 1 : 0;
          if (next <= 0) weOwnCooldownRef.current = false;
          return next;
        });
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
    // Only re-run when we start/stop the timer; tick reads refs so it always has latest state
     
  }, [runDoorTimer]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    let doorInterval: ReturnType<typeof setInterval> | null = null;
    const pollDoor = () => {
      if (document.visibilityState === "visible") fetchDoorState();
    };
    const startPolling = () => {
      if (doorInterval) return;
      pollDoor();
      doorInterval = setInterval(pollDoor, 1000);
    };
    const stopPolling = () => {
      if (doorInterval) {
        clearInterval(doorInterval);
        doorInterval = null;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") startPolling();
      else stopPolling();
    };
    if (document.visibilityState === "visible") startPolling();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [fetchDoorState]);

  const ignorePollsForMs = useCallback((ms: number) => {
    ignorePollUntilRef.current = Date.now() + ms;
  }, []);

  return {
    doorState,
    countdown,
    cooldown,
    unlockedAt,
    setDoorState,
    setCountdown,
    setCooldown,
    setUnlockedAt,
    fetchDoorState,
    ignorePollsForMs,
  };
}

/**
 * Local display start time for the unlock ring/countdown. When the user unlocks,
 * set this to Date.now() so the ring starts full and drains smoothly. Clears when door leaves "open".
 * Use with getDisplayUnlockAt() for UnlockDoor displayUnlockAt prop.
 */
export function useLocalDisplayStart(doorState: DoorState): [
  number | null,
  React.Dispatch<React.SetStateAction<number | null>>,
] {
  const [localDisplayStart, setLocalDisplayStart] = useState<number | null>(null);

  const value = doorState === "open" ? localDisplayStart : null;

  return [value, setLocalDisplayStart];
}
