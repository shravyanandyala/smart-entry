"use client";

/**
 * Shared unlock UI: pulsating ring when idle, full-brightness ring that drains over 5s when open.
 * Use with useDoorState, useLocalDisplayStart, getDisplayUnlockAt, and applyUnlockSuccess for resident/guest dashboards.
 */
import { useEffect, useRef, useState } from "react";
import { UNLOCK_DURATION_SEC } from "@/lib/door";
import { LockIcon } from "@/components/icons/LockIcon";

export type DoorState = "locked" | "unlocking" | "open";

export interface UnlockDoorProps {
  doorState: DoorState;
  countdown: number; // from hook; used for aria-label when not deriving from displayUnlockAt
  cooldown: number;
  /** When open, start of the 5s window (ms). For local unlock use Date.now() when API returns; keeps ring and countdown in sync. */
  displayUnlockAt?: number | null;
  onUnlock: () => Promise<void>;
  minHeight?: string;
}

const DURATION_MS = UNLOCK_DURATION_SEC * 1000;

/** Duration of one full brightness pulse cycle when idle (e.g. "2s", "1.5s"). */
const RING_GLOW_PULSE_DURATION = "3s";

export function UnlockDoor({
  doorState,
  countdown,
  cooldown,
  displayUnlockAt,
  onUnlock,
  minHeight = "50vh",
}: UnlockDoorProps) {
  const disabled = doorState !== "locked" || cooldown > 0;

  const circleSize = 200;
  const strokeWidth = 12;
  const r = (circleSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const cx = circleSize / 2;
  const cy = circleSize / 2;

  // Single source of truth when open: derive both ring and countdown from displayUnlockAt
  const [displayProgress, setDisplayProgress] = useState(1);
  const [displaySeconds, setDisplaySeconds] = useState(0);
  const displayStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (doorState === "open" && displayUnlockAt != null && displayUnlockAt > 0) {
      displayStartRef.current = displayUnlockAt;
    }
  }, [doorState, displayUnlockAt]);

  const runningDisplayTimer =
    (doorState === "open" && displayUnlockAt != null && displayUnlockAt > 0) ||
    (doorState === "locked" && displayProgress > 0 && displayProgress < 1);

  useEffect(() => {
    if (!runningDisplayTimer) {
      if (displayProgress <= 0) {
        displayStartRef.current = null;
      }
      return;
    }
    const start = displayStartRef.current;
    if (start == null) return;
    let raf = 0;
    const step = () => {
      const elapsed = Date.now() - start;
      const progress = Math.max(0, 1 - elapsed / DURATION_MS);
      const seconds = Math.ceil(Math.max(0, (DURATION_MS - elapsed) / 1000));
      setDisplayProgress(progress);
      setDisplaySeconds(seconds);
      if (progress > 0) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runningDisplayTimer]);

  // Reset display state when timer stops and progress has drained
  const effectiveDisplayProgress = !runningDisplayTimer && displayProgress <= 0 ? 1 : displayProgress;
  const effectiveDisplaySeconds = !runningDisplayTimer && displayProgress <= 0 ? 0 : displaySeconds;

  const useDisplayTimer =
    doorState === "open" && displayUnlockAt != null && displayUnlockAt > 0;
  const cd =
    useDisplayTimer || effectiveDisplayProgress > 0
      ? effectiveDisplaySeconds
      : Math.max(0, Math.min(countdown, UNLOCK_DURATION_SEC));
  // Timer ring only when open and draining, or locked but ring still draining (0 < progress < 1).
  // When locked with progress === 1 we're idle → show pulsating ring, not timer.
  const showTimerRing =
    (doorState === "open" && cd > 0) ||
    (doorState === "locked" && effectiveDisplayProgress > 0 && effectiveDisplayProgress < 1);
  const strokeDashoffset = circumference * (1 - (showTimerRing ? effectiveDisplayProgress : 1));
  const ringActive = doorState === "unlocking" || showTimerRing;
  const showRing =
    ringActive || (doorState === "locked" && cooldown === 0);
  const showCooldownRing = doorState === "locked" && cooldown > 0;

  // Show unlocked icon whenever we're open or unlocking; only show locked when doorState is "locked".
  const latchedUnlocked = doorState === "unlocking" || doorState === "open";

  // bump once per click (keeps jump from re-triggering due to state ticks)
  const [bumpToken, setBumpToken] = useState(0);
  const handleClick = async () => {
    if (disabled) return;
    setBumpToken((t) => t + 1);
    await onUnlock();
  };

  const centerCircleClass =
    cooldown > 0
      ? "flex h-28 w-28 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900/50 transition-colors duration-300"
      : "flex h-28 w-28 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 transition-colors duration-300";

  const openWithTime = doorState === "open" && cd > 0;
  const lockIconColor =
    openWithTime
      ? "text-white"
      : cooldown > 0
        ? "text-zinc-500"
        : "text-zinc-300";

  return (
    <div className="flex flex-col items-center justify-center py-6" style={{ minHeight }}>
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled}
        className="relative touch-manipulation select-none rounded-full focus:outline-none focus:ring-2 focus:ring-zinc-600 focus:ring-offset-2 focus:ring-offset-[#09090b] disabled:pointer-events-none"
        aria-label={
          doorState === "open" && cd > 0
            ? `Door open, ${cd}s left`
            : cooldown > 0
              ? `Cooldown ${cooldown}s`
              : "Unlock door"
        }
      >
        <svg
          width={circleSize}
          height={circleSize}
          viewBox={`0 0 ${circleSize} ${circleSize}`}
          className="overflow-visible"
        >
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-zinc-800"
          />

          {/* Ring: pulsating 30–60% when locked (tap-ready); full brightness on tap then timer; dim full ring during cooldown */}
          {(showRing || showCooldownRing) && (
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={showTimerRing ? strokeDashoffset : 0}
              className={
                showCooldownRing
                  ? "text-zinc-500 opacity-50 transition-opacity duration-300"
                  : `text-white transition-opacity duration-300 ${
                      ringActive ? "opacity-100" : ""
                    }`
              }
              style={
                showCooldownRing
                  ? undefined
                  : ringActive
                    ? undefined
                    : {
                        animation: `ring-glow-pulse ${RING_GLOW_PULSE_DURATION} ease-in-out infinite`,
                      }
              }
              transform={`rotate(-90 ${cx} ${cy})`}
            />
          )}
        </svg>

        <span className="absolute inset-0 flex items-center justify-center">
          <span className={`${centerCircleClass} overflow-visible`} aria-hidden>
            <LockIcon
              size="h-14 w-14"
              unlocked={latchedUnlocked}
              bumpToken={bumpToken}
              className={`transition-colors duration-300 ${lockIconColor}`}
            />
          </span>
        </span>
      </button>

      <p className="mt-4 text-center text-sm text-zinc-500">
        {showTimerRing ? (
          <>
            <span className="block">Unlocked</span>
            <span className="mt-1 block tabular-nums">{cd}s</span>
          </>
        ) : doorState === "open" ? (
          <>
            <span className="block">Locked</span>
            <span className="mt-1 block tabular-nums">0s</span>
          </>
        ) : cooldown > 0 ? (
          <span className="block font-medium text-zinc-400">
            Please wait {cooldown} seconds before unlocking again
          </span>
        ) : (
          "Tap to unlock"
        )}
      </p>
    </div>
  );
}