"use client";

import { signOut, useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { ErrorMessage } from "@/components/ErrorMessage";
import { UnlockDoor } from "@/components/UnlockDoor";
import { Card } from "@/components/Card";
import { useDoorState, useLocalDisplayStart } from "@/hooks/useDoorState";
import { applyUnlockSuccess, getDisplayUnlockAt } from "@/lib/door";

export default function GuestDashboard() {
  const { data: session } = useSession();
  const [error, setError] = useState<string | null>(null);
  const {
    doorState,
    countdown,
    cooldown,
    unlockedAt,
    setDoorState,
    setCooldown,
    setUnlockedAt,
    fetchDoorState,
    ignorePollsForMs,
  } = useDoorState("/api/guest/door-state", {
    onUnauthorized: useMemo(
      () => () => signOut({ callbackUrl: "/guest/login" }),
      []
    ),
  });
  const [localDisplayStart, setLocalDisplayStart] = useLocalDisplayStart(doorState);

  useEffect(() => {
    fetchDoorState();
  }, [fetchDoorState]);

  async function handleUnlock() {
    if (doorState !== "locked" || cooldown > 0) return;
    ignorePollsForMs(3000);
    setDoorState("unlocking");
    setError(null);

    try {
      const res = await fetch("/api/guest/unlock", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          await signOut({ callbackUrl: "/guest/login" });
          return;
        }
        setError(data.error || "Failed to unlock");
        setDoorState("locked");
        return;
      }

      applyUnlockSuccess(data, {
        setLocalDisplayStart,
        setUnlockedAt,
        setDoorState,
        setCooldown,
      });
    } catch {
      setError("Something went wrong");
      setDoorState("locked");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <h1 className="text-lg font-semibold text-white">
          Welcome, {session?.user?.name}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          You have temporary access to unlock the front door.
        </p>
      </Card>

      <UnlockDoor
        doorState={doorState}
        countdown={countdown}
        cooldown={cooldown}
        displayUnlockAt={getDisplayUnlockAt(doorState, localDisplayStart, unlockedAt)}
        onUnlock={handleUnlock}
        minHeight="50vh"
      />

      {error && (
        <ErrorMessage className="mt-4">
          {error}
        </ErrorMessage>
      )}
    </div>
  );
}
