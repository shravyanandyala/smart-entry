"use client";

import { useState, useEffect, useCallback } from "react";
import type { ApartmentWithResidents } from "@/lib/types";
import { ResidentManagement } from "@/components/ResidentManagement";
import { Spinner } from "@/components/Spinner";

export default function AdminApartmentsPage() {
  const [apartments, setApartments] = useState<ApartmentWithResidents[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addUnit, setAddUnit] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUnit, setEditUnit] = useState("");
  const [addResidentApt, setAddResidentApt] = useState<string | null>(null);
  const [residentFirstName, setResidentFirstName] = useState("");
  const [residentLastName, setResidentLastName] = useState("");
  const [residentPhone, setResidentPhone] = useState("");
  const [newResidentPin, setNewResidentPin] = useState<{ apartmentId: string; pin: string } | null>(null);
  const [pinRegenerating, setPinRegenerating] = useState<string | null>(null);
  const [regeneratedPin, setRegeneratedPin] = useState<{ residentId: string; pin: string } | null>(null);

  const fetchApartments = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/apartments");
      if (res.ok) {
        const data = await res.json();
        setApartments(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApartments();
  }, [fetchApartments]);

  async function handleCreateApartment(e: React.FormEvent) {
    e.preventDefault();
    if (!addUnit.trim()) return;
    try {
      const res = await fetch("/api/admin/apartments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitNumber: addUnit.trim() }),
      });
      if (res.ok) {
        setShowAddModal(false);
        setAddUnit("");
        fetchApartments();
      }
    } catch {
      // ignore
    }
  }

  function startEdit(apt: ApartmentWithResidents) {
    setEditingId(apt.id);
    setEditUnit(apt.unit_number);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditUnit("");
  }

  async function handleUpdateApartment(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId || !editUnit.trim()) return;
    try {
      const res = await fetch(`/api/admin/apartments/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitNumber: editUnit.trim() }),
      });
      if (res.ok) {
        cancelEdit();
        fetchApartments();
      }
    } catch {
      // ignore
    }
  }

  async function handleDeleteApartment(id: string) {
    if (!confirm("Delete this apartment and all its residents and visits?"))
      return;
    try {
      const res = await fetch(`/api/admin/apartments/${id}`, {
        method: "DELETE",
      });
      if (res.ok) fetchApartments();
    } catch {
      // ignore
    }
  }

  function openAddResident(aptId: string) {
    setAddResidentApt(aptId);
    setResidentFirstName("");
    setResidentLastName("");
    setResidentPhone("");
    setNewResidentPin(null);
  }

  async function handleDeleteResident(id: string) {
    if (!confirm("Remove this resident?")) return;
    try {
      const res = await fetch("/api/admin/residents", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        setRegeneratedPin((prev) => (prev?.residentId === id ? null : prev));
        fetchApartments();
      }
    } catch {
      // ignore
    }
  }

  async function handleRegeneratePin(residentId: string) {
    setPinRegenerating(residentId);
    try {
      const res = await fetch("/api/admin/residents/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ residentId }),
      });
      if (res.ok) {
        const data = await res.json();
        setRegeneratedPin({ residentId, pin: data.pin ?? "" });
        setTimeout(() => setRegeneratedPin(null), 15000);
      }
    } catch {
      // ignore
    } finally {
      setPinRegenerating(null);
    }
  }

  const inputClass =
    "rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-white">Apartments</h1>
        <button
          onClick={() => setShowAddModal(true)}
          className="rounded-md bg-white px-3.5 py-1.5 text-sm font-medium text-black transition-colors hover:bg-zinc-200"
        >
          Add Apartment
        </button>
      </div>

      <div className="space-y-4">
        {apartments.map((apt) => (
          <div
            key={apt.id}
            className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-5"
          >
            {editingId === apt.id ? (
              <form onSubmit={handleUpdateApartment} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Unit number
                  </label>
                  <input
                    type="text"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className={`w-full ${inputClass}`}
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-black transition-colors hover:bg-zinc-200"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-medium text-white">
                      Apt {apt.unit_number}
                    </h2>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => startEdit(apt)}
                      className="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteApartment(apt.id)}
                      className="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <ResidentManagement
                  apartment={apt}
                  addFormOpen={addResidentApt === apt.id}
                  formFirstName={residentFirstName}
                  formLastName={residentLastName}
                  formPhone={residentPhone}
                  onFormFirstName={setResidentFirstName}
                  onFormLastName={setResidentLastName}
                  onFormPhone={setResidentPhone}
                  onOpenAddForm={() => openAddResident(apt.id)}
                  onCloseAddForm={() => setAddResidentApt(null)}
                  onAddResident={async (firstName, lastName, phoneNumber) => {
                    const res = await fetch("/api/admin/residents", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        apartmentId: apt.id,
                        firstName,
                        lastName,
                        phoneNumber,
                      }),
                    });
                    if (!res.ok) return null;
                    const data = await res.json();
                    setNewResidentPin({ apartmentId: apt.id, pin: data.pin ?? "" });
                    setAddResidentApt(null);
                    setResidentFirstName("");
                    setResidentLastName("");
                    setResidentPhone("");
                    fetchApartments();
                    setTimeout(() => setNewResidentPin(null), 15000);
                    return data.pin != null ? { pin: data.pin } : null;
                  }}
                  onRemoveResident={handleDeleteResident}
                  onRegeneratePin={handleRegeneratePin}
                  newResidentPin={newResidentPin?.apartmentId === apt.id ? newResidentPin.pin : null}
                  regeneratedPin={regeneratedPin}
                  residentIdRegenerating={pinRegenerating}
                />
              </>
            )}
          </div>
        ))}

        {apartments.length === 0 && (
          <div className="rounded-lg border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-600">
            No apartments yet. Add one to get started.
          </div>
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-[#09090b] p-6">
            <h2 className="mb-4 text-lg font-semibold text-white">
              Add Apartment
            </h2>
            <form onSubmit={handleCreateApartment} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">
                  Unit number
                </label>
                <input
                  type="text"
                  value={addUnit}
                  onChange={(e) => setAddUnit(e.target.value)}
                  className={`w-full ${inputClass}`}
                  placeholder="e.g. 101"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-md border border-zinc-700 px-4 py-2 text-sm text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-zinc-200"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
