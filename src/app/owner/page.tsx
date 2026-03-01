"use client";

import { signOut } from "next-auth/react";
import { useState, useEffect, useCallback, useMemo } from "react";
import { UnlockDoor } from "@/components/UnlockDoor";
import { GuestCodeForm } from "@/components/GuestCodeForm";
import { GuestPinList } from "@/components/GuestPinList";
import { DoorHealthBox } from "@/components/DoorHealthBox";
import { useDoorState, useLocalDisplayStart } from "@/hooks/useDoorState";
import { applyUnlockSuccess, getDisplayUnlockAt } from "@/lib/door";
import type { ApartmentWithResidents } from "@/lib/types";
import { ResidentManagement } from "@/components/ResidentManagement";
import { Spinner } from "@/components/Spinner";

type Tab = "door" | "units" | "guests";

interface OwnerGuest {
  id: string;
  name: string;
  expires_at: string;
  created_at: string;
  created_by_owner_id: string | null;
  apartment_id: string | null;
}

interface GuestActivityItem {
  id: string;
  actor_name: string;
  created_at: string;
}

export default function OwnerDashboard() {
  const [apartments, setApartments] = useState<ApartmentWithResidents[]>([]);
  const [apartmentsLoading, setApartmentsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("door");
  const [addResidentApt, setAddResidentApt] = useState<string | null>(null);
  const [residentFirstName, setResidentFirstName] = useState("");
  const [residentLastName, setResidentLastName] = useState("");
  const [residentPhone, setResidentPhone] = useState("");
  const [newResidentPin, setNewResidentPin] = useState<{ apartmentId: string; pin: string } | null>(null);
  const [pinRegenerating, setPinRegenerating] = useState<string | null>(null);
  const [regeneratedPin, setRegeneratedPin] = useState<{ residentId: string; pin: string } | null>(null);

  const [guestPins, setGuestPins] = useState<OwnerGuest[]>([]);
  const [guestPinsLoading, setGuestPinsLoading] = useState(false);
  const [newGuestPin, setNewGuestPin] = useState<string | null>(null);
  const [revokingGuestId, setRevokingGuestId] = useState<string | null>(null);

  const [guestActivity, setGuestActivity] = useState<GuestActivityItem[]>([]);
  const [guestActivityLoading, setGuestActivityLoading] = useState(false);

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
  } = useDoorState("/api/owner/door-state", {
    onUnauthorized: useMemo(
      () => () => signOut({ callbackUrl: "/owner/login" }),
      []
    ),
  });

  const [localDisplayStart, setLocalDisplayStart] = useLocalDisplayStart(doorState);

  const fetchApartments = useCallback(async () => {
    setApartmentsLoading(true);
    try {
      const res = await fetch("/api/owner/apartments", { credentials: "include" });
      if (res.status === 401) {
        await signOut({ callbackUrl: "/owner/login" });
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setApartments(data);
      }
    } finally {
      setApartmentsLoading(false);
    }
  }, []);

  const fetchGuestPins = useCallback(async () => {
    setGuestPinsLoading(true);
    try {
      const res = await fetch("/api/owner/guests", { credentials: "include" });
      if (res.status === 401) {
        await signOut({ callbackUrl: "/owner/login" });
        return;
      }
      if (res.ok) setGuestPins(await res.json());
    } finally {
      setGuestPinsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApartments();
    fetchDoorState();
  }, [fetchApartments, fetchDoorState]);

  const fetchGuestActivity = useCallback(async () => {
    setGuestActivityLoading(true);
    try {
      const res = await fetch("/api/owner/guest-activity?limit=20", { credentials: "include" });
      if (res.status === 401) {
        await signOut({ callbackUrl: "/owner/login" });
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

  async function handleUnlock() {
    if (doorState !== "locked" || cooldown > 0) return;
    ignorePollsForMs(3000);
    setDoorState("unlocking");
    setError(null);
    try {
      const res = await fetch("/api/owner/unlock", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          await signOut({ callbackUrl: "/owner/login" });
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
    } catch {
      setError("Failed to unlock");
      setDoorState("locked");
    }
  }

  return (
    <div className="space-y-6">
        <DoorHealthBox apiUrl="/api/owner/door-health" />

        <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-900/30 p-1">
          {(["door", "units", "guests"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex-1 rounded-md px-2 py-2 text-sm font-medium capitalize transition-colors ${
                activeTab === tab
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === "door" && (
          <>
            <UnlockDoor
              doorState={doorState}
              countdown={countdown}
              cooldown={cooldown}
              displayUnlockAt={getDisplayUnlockAt(doorState, localDisplayStart, unlockedAt)}
              onUnlock={handleUnlock}
              minHeight="50vh"
            />
            {error && (
              <p className="mt-2 text-sm text-red-400">{error}</p>
            )}
          </>
        )}

        {activeTab === "units" && (
          <div>
            <h2 className="mb-3 text-sm font-medium text-zinc-400">Your units</h2>
            {apartmentsLoading ? (
              <div className="flex justify-center py-12">
                <Spinner />
              </div>
            ) : apartments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-600">
                No units assigned. Contact the admin.
              </p>
            ) : (
              <div className="space-y-4">
                {apartments.map((apt) => (
                  <div
                    key={apt.id}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-5"
                  >
                    <p className="text-sm font-medium text-white">
                      {apt.display_name || apt.unit_number}
                    </p>
                    <ResidentManagement
                      apartment={apt}
                      addFormOpen={addResidentApt === apt.id}
                      formFirstName={residentFirstName}
                      formLastName={residentLastName}
                      formPhone={residentPhone}
                      onFormFirstName={setResidentFirstName}
                      onFormLastName={setResidentLastName}
                      onFormPhone={setResidentPhone}
                      onOpenAddForm={() => {
                        setAddResidentApt(apt.id);
                        setResidentFirstName("");
                        setResidentLastName("");
                        setResidentPhone("");
                      }}
                      onCloseAddForm={() => {
                        setAddResidentApt(null);
                        setResidentFirstName("");
                        setResidentLastName("");
                        setResidentPhone("");
                      }}
                      onAddResident={async (firstName, lastName, phoneNumber) => {
                        const res = await fetch("/api/owner/residents", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            apartmentId: apt.id,
                            firstName,
                            lastName,
                            phoneNumber,
                          }),
                          credentials: "include",
                        });
                        if (!res.ok) return null;
                        const d = await res.json();
                        setNewResidentPin({ apartmentId: apt.id, pin: d.pin ?? "" });
                        setAddResidentApt(null);
                        setResidentFirstName("");
                        setResidentLastName("");
                        setResidentPhone("");
                        fetchApartments();
                        setTimeout(() => setNewResidentPin(null), 15000);
                        return d.pin != null ? { pin: d.pin } : null;
                      }}
                      onRemoveResident={async (id) => {
                        const res = await fetch("/api/owner/residents", {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id }),
                          credentials: "include",
                        });
                        if (res.ok) {
                          setRegeneratedPin((p) => (p?.residentId === id ? null : p));
                          fetchApartments();
                        }
                      }}
                      onRegeneratePin={async (residentId) => {
                        setPinRegenerating(residentId);
                        try {
                          const res = await fetch("/api/owner/residents/pin", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ residentId }),
                            credentials: "include",
                          });
                          if (res.ok) {
                            const d = await res.json();
                            setRegeneratedPin({ residentId, pin: d.pin ?? "" });
                            setTimeout(() => setRegeneratedPin(null), 15000);
                          }
                        } finally {
                          setPinRegenerating(null);
                        }
                      }}
                      newResidentPin={newResidentPin?.apartmentId === apt.id ? newResidentPin.pin : null}
                      regeneratedPin={regeneratedPin}
                      residentIdRegenerating={pinRegenerating}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "guests" && (
          <div>
            <h2 className="mb-3 text-sm font-medium text-zinc-400">Guests</h2>
            <p className="mb-4 text-xs text-zinc-500">
              Create temporary codes for guests (assigned to you). You’ll get a notification when they open the door.
            </p>
            <div className="mb-6">
              <GuestCodeForm
                onSubmit={async (name, expiresAt) => {
                  const res = await fetch("/api/owner/guests", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      name,
                      expiresAt: new Date(expiresAt).toISOString(),
                    }),
                    credentials: "include",
                  });
                  if (!res.ok) return null;
                  const d = await res.json();
                  setNewGuestPin(d.pin ?? null);
                  return d.pin != null ? { pin: d.pin } : null;
                }}
                onSuccess={fetchGuestPins}
                newPin={newGuestPin}
                onClearNewPin={() => setNewGuestPin(null)}
                clearNewPinAfterMs={15000}
              />
            </div>
            <GuestPinList
              guests={guestPins}
              loading={guestPinsLoading}
              onRevoke={async (id) => {
                setRevokingGuestId(id);
                try {
                  const res = await fetch(`/api/owner/guests/${id}`, {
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

            <h2 className="mb-2 mt-8 text-sm font-medium text-zinc-400">When your guests used the door</h2>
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
    </div>
  );
}
