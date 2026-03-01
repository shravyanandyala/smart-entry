"use client";

import { signOut } from "next-auth/react";
import { useState, useEffect, useCallback, useMemo } from "react";
import { ErrorMessage } from "@/components/ErrorMessage";
import { UnlockDoor } from "@/components/UnlockDoor";
import { BellIcon, PersonIcon } from "@/components/icons";
import { LockIcon } from "@/components/icons/LockIcon";
import { Card } from "@/components/Card";
import { Spinner } from "@/components/Spinner";
import { GuestCodeForm } from "@/components/GuestCodeForm";
import { GuestPinList } from "@/components/GuestPinList";
import { useDoorState, useLocalDisplayStart } from "@/hooks/useDoorState";
import { applyUnlockSuccess, getDisplayUnlockAt } from "@/lib/door";
import Image from "next/image";

interface Visit {
  id: string;
  visitor_name: string;
  visitor_message: string;
  photo_blob_url: string;
  status: "pending" | "unlocked" | "denied" | "expired";
  responded_by: string | null;
  created_at: string;
}

interface EntryLogItem {
  id: string;
  actor_name: string;
  actor_type: "resident" | "guest";
  created_at: string;
}

interface ResidentGuest {
  id: string;
  name: string;
  expires_at: string;
  created_at: string;
  created_by_resident_id: string | null;
  apartment_id: string | null;
}

function photoDisplayUrl(visitId: string): string {
  return `/api/visits/photo?visitId=${encodeURIComponent(visitId)}`;
}

function hasVisitPhoto(visit: { photo_blob_url?: string | null }): boolean {
  const p = (visit.photo_blob_url ?? "").trim();
  return p.length > 0 && p.includes("visits/");
}

function PhotoThumb({
  url,
  alt,
  onExpand,
}: {
  url: string;
  alt: string;
  onExpand: () => void;
}) {
  const [errored, setErrored] = useState(false);
  const showPlaceholder = !url || errored;

  if (showPlaceholder) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900">
        <PersonIcon size="h-5 w-5" className="text-zinc-400" />
      </div>
    );
  }
  return (
    <button onClick={onExpand} className="shrink-0">
      <Image
        src={url}
        alt={alt}
        width={48}
        height={48}
        className="h-12 w-12 rounded-md border border-zinc-800 object-cover"
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        onError={() => setErrored(true)}
        unoptimized
      />
    </button>
  );
}

export default function ResidentDashboard() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [entryLogs, setEntryLogs] = useState<EntryLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [photoModal, setPhotoModal] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [pushEnabled, setPushEnabled] = useState<boolean | null>(null);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [showEnabledPopup, setShowEnabledPopup] = useState(false);
  const [activeTab, setActiveTab] = useState<"door" | "log" | "guests">("door");
  const [guestPins, setGuestPins] = useState<ResidentGuest[]>([]);
  const [guestPinsLoading, setGuestPinsLoading] = useState(false);
  const [newGuestPin, setNewGuestPin] = useState<string | null>(null);
  const [revokingGuestId, setRevokingGuestId] = useState<string | null>(null);
  const [guestActivity, setGuestActivity] = useState<{ id: string; actor_name: string; created_at: string }[]>([]);
  const [guestActivityLoading, setGuestActivityLoading] = useState(false);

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
  } = useDoorState("/api/resident/door-state", {
    onUnauthorized: useMemo(
      () => () => signOut({ callbackUrl: "/resident/login" }),
      []
    ),
  });

  const fetchVisits = useCallback(async () => {
    try {
      const res = await fetch("/api/resident/visits", {
        credentials: "include",
      });
      if (res.status === 401) {
        await signOut({ callbackUrl: "/resident/login" });
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setVisits(data.visits);
        if (data.entryLogs) setEntryLogs(data.entryLogs);
        if (data.pushEnabled !== undefined) setPushEnabled(data.pushEnabled);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchGuestPins = useCallback(async () => {
    setGuestPinsLoading(true);
    try {
      const res = await fetch("/api/resident/guests", { credentials: "include" });
      if (res.status === 401) {
        await signOut({ callbackUrl: "/resident/login" });
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setGuestPins(data);
      }
    } finally {
      setGuestPinsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVisits();
    fetchDoorState();
  }, [fetchVisits, fetchDoorState]);

  const fetchGuestActivity = useCallback(async () => {
    setGuestActivityLoading(true);
    try {
      const res = await fetch("/api/resident/guest-activity?limit=20", { credentials: "include" });
      if (res.status === 401) {
        await signOut({ callbackUrl: "/resident/login" });
        return;
      }
      if (res.ok) setGuestActivity(await res.json());
    } finally {
      setGuestActivityLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "guests") {
      fetchGuestPins();
      fetchGuestActivity();
    }
  }, [activeTab, fetchGuestPins, fetchGuestActivity]);

  const [localDisplayStart, setLocalDisplayStart] = useLocalDisplayStart(doorState);

  useEffect(() => {
    if (!showEnabledPopup) return;
    const t = setTimeout(() => setShowEnabledPopup(false), 2500);
    return () => clearTimeout(t);
  }, [showEnabledPopup]);

  async function handlePushEnable() {
    setPushLoading(true);
    setPushError(null);
    try {
      if (typeof window === "undefined") return;
      if (!window.isSecureContext) {
        setPushError("Push requires HTTPS.");
        return;
      }
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
        const isStandalone = (navigator as { standalone?: boolean }).standalone === true;
        if (isIOS && !isStandalone) {
          setPushError("On iPhone/iPad, add to Home Screen first, then open from there and enable.");
        } else {
          setPushError("Push isn't supported in this browser.");
        }
        return;
      }
      if (!("PushManager" in window)) {
        setPushError("Push isn't supported in this browser.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushError("Permission denied");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const vapidRes = await fetch("/api/push/vapid-public", { cache: "no-store" });
      if (!vapidRes.ok) {
        const d = await vapidRes.json().catch(() => ({}));
        setPushError(d.error || "Push not configured");
        return;
      }
      const { publicKey } = await vapidRes.json();
      const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
      const base64 = (publicKey + padding).replace(/-/g, "+").replace(/_/g, "/");
      const keyBuf = new Uint8Array(
        atob(base64)
          .split("")
          .map((c) => c.charCodeAt(0))
      );
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBuf,
      });
      const subJson = sub.toJSON();
      const res = await fetch("/api/resident/push-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setPushError(d.error || "Failed to save subscription");
        return;
      }
      setPushEnabled(true);
      setPushError(null);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(50);
      }
      setShowEnabledPopup(true);
    } catch (err) {
      setPushError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPushLoading(false);
    }
  }

  // Poll for visits when tab is visible (door state is polled by useDoorState)
  useEffect(() => {
    if (typeof document === "undefined") return;
    let visitInterval: ReturnType<typeof setInterval> | null = null;
    const pollVisits = () => {
      if (document.visibilityState === "visible") fetchVisits();
    };
    const startPolling = () => {
      if (visitInterval) return;
      pollVisits();
      visitInterval = setInterval(pollVisits, 5000);
    };
    const stopPolling = () => {
      if (visitInterval) {
        clearInterval(visitInterval);
        visitInterval = null;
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
  }, [fetchVisits]);

  async function handleUnlock() {
    if (doorState !== "locked" || cooldown > 0) return;
    ignorePollsForMs(3000);
    setDoorState("unlocking");
    setError(null);

    try {
      const res = await fetch("/api/resident/unlock", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          await signOut({ callbackUrl: "/resident/login" });
          return;
        }
        setError(data.error || "Failed to unlock");
        setDoorState("locked");
        return;
      }

      ignorePollsForMs(3000);
      applyUnlockSuccess(data, {
        setLocalDisplayStart,
        setUnlockedAt,
        setDoorState,
        setCooldown,
      });
      fetchVisits(); // refresh so any pending visit marked unlocked by API shows up
    } catch {
      setError("Something went wrong");
      setDoorState("locked");
    }
  }

  async function handleVisitAction(visitId: string, action: "unlock" | "deny") {
    setRespondingId(visitId);
    setError(null);
    if (action === "unlock") ignorePollsForMs(3000);

    try {
      const res = await fetch(`/api/resident/visits/${visitId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          await signOut({ callbackUrl: "/resident/login" });
          return;
        }
        setError(data.error || `Failed to ${action}`);
        setRespondingId(null);
        return;
      }

      setVisits((prev) =>
        prev.map((v) =>
          v.id === visitId ? { ...v, status: data.status } : v
        )
      );

      if (action === "unlock") {
        applyUnlockSuccess(data, {
          setLocalDisplayStart,
          setUnlockedAt,
          setDoorState,
          setCooldown,
        });
      }
    } catch {
      setError("Something went wrong");
    } finally {
      setRespondingId(null);
    }
  }

  function statusBadge(status: Visit["status"]) {
    const config = {
      pending: "bg-zinc-800 text-zinc-300",
      unlocked: "bg-zinc-800 text-white",
      denied: "bg-zinc-800 text-zinc-500",
      expired: "bg-zinc-800/50 text-zinc-600",
    };
    return (
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-medium ${config[status]}`}
      >
        {status}
      </span>
    );
  }

  const pendingVisits = visits.filter((v) => v.status === "pending");
  const activePending = pendingVisits[0] ?? null;

  type LogEntry =
    | { kind: "visit"; data: Visit }
    | { kind: "unlock"; data: EntryLogItem };

  const mergedLog: LogEntry[] = [
    ...visits.map((v): LogEntry => ({ kind: "visit", data: v })),
    ...entryLogs.map((e): LogEntry => ({ kind: "unlock", data: e })),
  ].sort(
    (a, b) =>
      new Date(b.data.created_at).getTime() -
      new Date(a.data.created_at).getTime()
  );

  return (
    <div className="space-y-6">
      <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-900/30 p-1">
        <button
          type="button"
          onClick={() => setActiveTab("door")}
          className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            activeTab === "door"
              ? "bg-zinc-800 text-white"
              : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
          }`}
        >
          Door
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("log")}
          className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            activeTab === "log"
              ? "bg-zinc-800 text-white"
              : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
          }`}
        >
          Entry log
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("guests")}
          className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            activeTab === "guests"
              ? "bg-zinc-800 text-white"
              : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
          }`}
        >
          Guests
        </button>
      </div>

      {activeTab === "door" && (
        <>
          {pushEnabled === false && (
            <Card>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800">
                  <BellIcon size="h-5 w-5" className="text-zinc-300" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white">Sign up for push notifications</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Get alerted when someone rings.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex justify-start">
                <button
                  type="button"
                  onClick={handlePushEnable}
                  disabled={pushLoading}
                  className="rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-600"
                >
                  {pushLoading ? "Enabling..." : "Enable"}
                </button>
              </div>
              {pushError && (
                <p className="mt-3 text-sm text-zinc-400">{pushError}</p>
              )}
            </Card>
          )}

          {activePending && (
            <div className="rounded-lg border border-zinc-700 bg-zinc-800/50 p-3">
              <p className="mb-2 text-xs font-medium text-zinc-500">
                Opening door for
              </p>
              <div className="flex items-center gap-3">
                <PhotoThumb
                  url={hasVisitPhoto(activePending) ? photoDisplayUrl(activePending.id) : ""}
                  alt={activePending.visitor_name}
                  onExpand={() =>
                    hasVisitPhoto(activePending) && setPhotoModal(photoDisplayUrl(activePending.id))
                  }
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">
                    {activePending.visitor_name}
                    {activePending.visitor_message?.trim()
                      ? ` – ${activePending.visitor_message.trim()}`
                      : ""}
                  </p>
                </div>
              </div>
            </div>
          )}

          <UnlockDoor
            doorState={doorState}
            countdown={countdown}
            cooldown={cooldown}
            displayUnlockAt={getDisplayUnlockAt(doorState, localDisplayStart, unlockedAt)}
            onUnlock={handleUnlock}
            minHeight="60vh"
          />

          {error && (
            <ErrorMessage>
              {error}
            </ErrorMessage>
          )}

        </>
      )}

      {activeTab === "log" && (
        <div>
          <h2 className="mb-3 text-sm font-medium text-zinc-400">
            Entry log
          </h2>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-800 border-t-white" />
            </div>
          ) : mergedLog.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-600">
              No entries yet
            </div>
          ) : (
            <div className="space-y-2">
              {mergedLog.map((entry) => {
                if (entry.kind === "visit") {
                  const visit = entry.data;
                  return (
                    <div
                      key={`visit-${visit.id}`}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 transition-colors hover:bg-zinc-800/50"
                    >
                      <div className="flex gap-3">
                        <PhotoThumb
                          url={hasVisitPhoto(visit) ? photoDisplayUrl(visit.id) : ""}
                          alt={visit.visitor_name}
                          onExpand={() =>
                            hasVisitPhoto(visit) && setPhotoModal(photoDisplayUrl(visit.id))
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-white truncate">
                              {visit.visitor_name}{visit.visitor_message?.trim() ? ` - ${visit.visitor_message.trim()}` : ""}
                            </p>
                            {statusBadge(visit.status)}
                          </div>
                          {visit.status === "unlocked" && visit.responded_by && (
                            <p className="mt-0.5 text-xs text-zinc-500">
                              {visit.responded_by} opened the door
                            </p>
                          )}
                          {visit.status === "denied" && visit.responded_by && (
                            <p className="mt-0.5 text-xs text-zinc-500">
                              {visit.responded_by} denied entry
                            </p>
                          )}
                          <p className="mt-0.5 text-xs text-zinc-600">
                            {new Date(visit.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      {visit.status === "pending" && (
                        <div className="mt-3 flex gap-2 border-t border-zinc-800 pt-3">
                          <button
                            onClick={() => handleVisitAction(visit.id, "unlock")}
                            disabled={respondingId === visit.id || doorState !== "locked"}
                            className="flex-1 rounded-md bg-white py-2 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-600"
                          >
                            {respondingId === visit.id ? "..." : "Unlock"}
                          </button>
                          <button
                            onClick={() => handleVisitAction(visit.id, "deny")}
                            disabled={respondingId === visit.id}
                            className="flex-1 rounded-md border border-zinc-700 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white disabled:text-zinc-700"
                          >
                            Deny
                          </button>
                        </div>
                      )}
                    </div>
                  );
                }

                const log = entry.data;
                return (
                  <div
                    key={`log-${log.id}`}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 transition-colors hover:bg-zinc-800/50"
                  >
                    <div className="flex gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900">
                        <LockIcon size="h-5 w-5" unlocked className="text-zinc-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-white truncate">
                            {log.actor_name}
                          </p>
                          <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-medium text-zinc-400">
                            {log.actor_type}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-600">
                          {new Date(log.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "guests" && (
        <div>
          <h2 className="mb-3 text-sm font-medium text-zinc-400">
            Guests
          </h2>
          <p className="mb-4 text-xs text-zinc-500">
            Create temporary codes for guests. You’ll get a notification when they open the door.
          </p>
          <div className="mb-6">
            <GuestCodeForm
              onSubmit={async (name, expiresAt) => {
                const res = await fetch("/api/resident/guests", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name,
                    expiresAt: new Date(expiresAt).toISOString(),
                  }),
                  credentials: "include",
                });
                if (!res.ok) return null;
                const data = await res.json();
                setNewGuestPin(data.pin ?? null);
                return data.pin != null ? { pin: data.pin } : null;
              }}
              onSuccess={fetchGuestPins}
              newPin={newGuestPin}
              onClearNewPin={() => setNewGuestPin(null)}
              clearNewPinAfterMs={15000}
              expiresInputId="resident-guest-expires-at"
            />
          </div>
          <GuestPinList
            guests={guestPins}
            loading={guestPinsLoading}
            onRevoke={async (id) => {
              setRevokingGuestId(id);
              try {
                const res = await fetch(`/api/resident/guests/${id}`, {
                  method: "DELETE",
                  credentials: "include",
                });
                if (res.ok) fetchGuestPins();
              } finally {
                setRevokingGuestId(null);
              }
            }}
            revokingId={revokingGuestId}
            emptyMessage="No guests yet."
          />

          <h2 className="mb-2 mt-8 text-sm font-medium text-zinc-400">
            When your guests used the door
          </h2>
          {guestActivityLoading ? (
            <div className="flex justify-center py-6">
              <Spinner size="sm" />
            </div>
          ) : guestActivity.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-600">
              No guest entries yet.
            </p>
          ) : (
            <div className="space-y-2">
              {guestActivity.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-2"
                >
                  <p className="text-sm text-white">{entry.actor_name}</p>
                  <p className="text-xs text-zinc-500">
                    {new Date(entry.created_at).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showEnabledPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setShowEnabledPopup(false)}
          role="dialog"
          aria-live="polite"
          aria-label="Notifications enabled"
        >
          <div
            className="flex flex-col items-center gap-4 rounded-2xl border border-zinc-700 bg-zinc-900 px-8 py-8 shadow-xl [animation:scale-in_0.3s_ease-out]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white bg-zinc-800">
              <svg viewBox="0 0 24 24" className="h-8 w-8 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <p className="text-lg font-semibold text-white">Notifications enabled</p>
            <p className="text-sm text-zinc-400">You&apos;ll get alerts when someone rings.</p>
          </div>
        </div>
      )}

      {photoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setPhotoModal(null)}
        >
          <Image
            src={photoModal}
            alt="Visitor"
            width={800}
            height={600}
            className="max-h-[90vh] max-w-[90vw] rounded-lg border border-zinc-800 object-contain"
            referrerPolicy="no-referrer"
            crossOrigin="anonymous"
            onClick={(e) => e.stopPropagation()}
            unoptimized
          />
        </div>
      )}
    </div>
  );
}
