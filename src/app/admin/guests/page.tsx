"use client";

import { useState, useEffect, useCallback } from "react";
import { GuestCodeForm } from "@/components/GuestCodeForm";
import { GuestPinList } from "@/components/GuestPinList";
import { Spinner } from "@/components/Spinner";
import type { GuestAccessWithCreator } from "@/lib/types";

export default function AdminGuestsPage() {
  const [guests, setGuests] = useState<GuestAccessWithCreator[]>([]);
  const [loading, setLoading] = useState(true);
  const [newGuestPin, setNewGuestPin] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [regeneratedPin, setRegeneratedPin] = useState<{ guestId: string; pin: string } | null>(null);

  const fetchGuests = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/guests");
      if (res.ok) {
        const data = await res.json();
        setGuests(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGuests();
  }, [fetchGuests]);

  async function handleAdd(name: string, expiresAt: string): Promise<{ pin: string } | null> {
    const res = await fetch("/api/admin/guests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, expiresAt: new Date(expiresAt).toISOString() }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    setNewGuestPin(data.pin ?? null);
    return data.pin != null ? { pin: data.pin } : null;
  }

  async function handleRegeneratePin(guestId: string) {
    setRegeneratingId(guestId);
    try {
      const res = await fetch("/api/admin/guests/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestId }),
      });
      if (res.ok) {
        const data = await res.json();
        setRegeneratedPin({ guestId, pin: data.pin ?? "" });
        setTimeout(() => setRegeneratedPin(null), 15000);
      }
    } catch {
      // ignore
    } finally {
      setRegeneratingId(null);
    }
  }

  async function handleRevoke(id: string) {
    const res = await fetch("/api/admin/guests", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setRegeneratedPin((prev) => (prev?.guestId === id ? null : prev));
      fetchGuests();
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-white">Guests</h1>

      <GuestCodeForm
        onSubmit={handleAdd}
        onSuccess={fetchGuests}
        newPin={newGuestPin}
        onClearNewPin={() => setNewGuestPin(null)}
        clearNewPinAfterMs={15000}
        namePlaceholder="Name"
        submitLabel="Add Guest"
        formTitle="Add temporary access"
      />

      <GuestPinList
        guests={guests}
        loading={false}
        onRevoke={handleRevoke}
        revokeConfirmMessage="Revoke this guest?"
        emptyMessage="No guests yet."
        showCreator
        onRegeneratePin={handleRegeneratePin}
        regeneratedPin={regeneratedPin}
        regeneratingId={regeneratingId}
      />
    </div>
  );
}
