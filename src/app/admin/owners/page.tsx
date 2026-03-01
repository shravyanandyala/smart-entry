"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Card } from "@/components/Card";
import { Spinner } from "@/components/Spinner";
import type { Apartment } from "@/lib/types";
import { formatPhone, formatPhoneInput, parsePhone } from "@/lib/phone";

interface OwnerWithApts {
  id: string;
  name: string;
  phone_number: string;
  created_at: string;
  apartment_ids: string[];
}

export default function AdminOwnersPage() {
  const [owners, setOwners] = useState<OwnerWithApts[]>([]);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [adding, setAdding] = useState(false);
  const [newOwnerPin, setNewOwnerPin] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editApartmentIds, setEditApartmentIds] = useState<string[]>([]);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [regeneratedPin, setRegeneratedPin] = useState<{ ownerId: string; pin: string } | null>(null);

  const name = useMemo(() => `${firstName.trim()} ${lastName.trim()}`, [firstName, lastName]);

  const fetchOwners = useCallback(async () => {
    const res = await fetch("/api/admin/owners");
    if (res.ok) {
      const data = await res.json();
      setOwners(data);
    }
  }, []);

  const fetchApartments = useCallback(async () => {
    const res = await fetch("/api/admin/apartments");
    if (res.ok) {
      const data = await res.json();
      setApartments(data);
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([fetchOwners(), fetchApartments()]);
      setLoading(false);
    })();
  }, [fetchOwners, fetchApartments]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phoneNumber.trim()) return;
    setAdding(true);
    try {
      const res = await fetch("/api/admin/owners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), phoneNumber: parsePhone(phoneNumber) }),
      });
      if (res.ok) {
        const data = await res.json();
        setNewOwnerPin(data.pin ?? null);
        setFirstName("");
        setLastName("");
        setPhoneNumber("");
        fetchOwners();
        setTimeout(() => setNewOwnerPin(null), 15000);
      }
    } finally {
      setAdding(false);
    }
  }

  function startEdit(owner: OwnerWithApts) {
    setEditingId(owner.id);
    setEditApartmentIds(owner.apartment_ids);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditApartmentIds([]);
  }

  async function saveEdit() {
    if (!editingId) return;
    try {
      const res = await fetch(`/api/admin/owners/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apartmentIds: editApartmentIds }),
      });
      if (res.ok) {
        cancelEdit();
        fetchOwners();
      }
    } catch {
      // ignore
    }
  }

  async function handleRegeneratePin(ownerId: string) {
    setRegeneratingId(ownerId);
    try {
      const res = await fetch("/api/admin/owners/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId }),
      });
      if (res.ok) {
        const data = await res.json();
        setRegeneratedPin({ ownerId, pin: data.pin ?? "" });
        setTimeout(() => setRegeneratedPin(null), 15000);
      }
    } catch {
      // ignore
    } finally {
      setRegeneratingId(null);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this owner? They will no longer be able to log in.")) return;
    try {
      const res = await fetch(`/api/admin/owners/${id}`, { method: "DELETE" });
      if (res.ok) {
        setRegeneratedPin((prev) => (prev?.ownerId === id ? null : prev));
        fetchOwners();
      }
    } catch {
      // ignore
    }
  }

  const inputClass =
    "rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-white">Owners</h1>

      <Card>
        <h2 className="mb-4 text-sm font-medium text-zinc-400">Add owner</h2>
        {newOwnerPin && (
          <p className="mb-3 rounded bg-zinc-800 px-3 py-2 text-sm text-white">
            New owner PIN: <strong className="font-mono">{newOwnerPin}</strong> — give to the owner. It won’t be shown again.
          </p>
        )}
        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
          <input
            type="text"
            placeholder="First name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className={inputClass}
            required
          />
          <input
            type="text"
            placeholder="Last name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className={inputClass}
            required
          />
          <input
            type="tel"
            placeholder="(555) 123-4567"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(formatPhoneInput(e.target.value))}
            className={inputClass}
            required
          />
          <button
            type="submit"
            disabled={adding}
            className="rounded-md bg-white px-4 py-2 text-sm font-medium text-black hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-600"
          >
            {adding ? "Adding..." : "Add owner"}
          </button>
        </form>
      </Card>

      <div className="space-y-2">
        {owners.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-600">
            No owners yet.
          </div>
        ) : (
          owners.map((owner) => (
            <div
              key={owner.id}
              className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-medium text-white">{owner.name}</h2>
                  {owner.phone_number ? (
                    <p className="text-xs text-zinc-500">{formatPhone(owner.phone_number)}</p>
                  ) : null}
                  {regeneratedPin?.ownerId === owner.id ? (
                    <p className="mt-1 text-xs text-white">
                      New PIN: <strong className="font-mono">{regeneratedPin.pin}</strong>
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRegeneratePin(owner.id)}
                    disabled={regeneratingId === owner.id}
                    className="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white disabled:text-zinc-600"
                  >
                    {regeneratingId === owner.id ? "..." : "Regenerate PIN"}
                  </button>
                  <button
                    onClick={() => handleDelete(owner.id)}
                    className="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-300"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className="mt-4 border-t border-zinc-800 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-zinc-500">Units</h3>
                  {editingId === owner.id ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="text-xs text-white transition-colors hover:underline"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="text-xs text-zinc-500 transition-colors hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEdit(owner)}
                      className="text-xs text-zinc-400 transition-colors hover:text-white"
                    >
                      Assign units
                    </button>
                  )}
                </div>

                {editingId === owner.id ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {apartments.map((apt) => (
                      <label
                        key={apt.id}
                        className="flex cursor-pointer items-center gap-2 rounded border border-zinc-700 px-2 py-1.5 text-sm transition-colors hover:border-zinc-600 hover:bg-zinc-800/50"
                      >
                        <input
                          type="checkbox"
                          checked={editApartmentIds.includes(apt.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setEditApartmentIds((ids) => [...ids, apt.id]);
                            } else {
                              setEditApartmentIds((ids) => ids.filter((i) => i !== apt.id));
                            }
                          }}
                          className="h-4 w-4 shrink-0 rounded border border-zinc-600 bg-zinc-800 text-white accent-zinc-400 focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2 focus:ring-offset-[#09090b]"
                        />
                        <span className="text-zinc-300">{apt.display_name || apt.unit_number}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {owner.apartment_ids.length === 0 ? (
                      <li className="text-xs text-zinc-600">No units assigned</li>
                    ) : (
                      owner.apartment_ids.map((aid) => {
                        const apt = apartments.find((a) => a.id === aid);
                        return (
                          <li
                            key={aid}
                            className="rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-300"
                          >
                            {apt?.display_name || apt?.unit_number || aid}
                          </li>
                        );
                      })
                    )}
                  </ul>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
