"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Card } from "@/components/Card";
import { Spinner } from "@/components/Spinner";
import { ErrorMessage } from "@/components/ErrorMessage";
import { formatPhone, formatPhoneInput, parsePhone } from "@/lib/phone";
import { useState, useEffect, useCallback } from "react";

const inputClass =
  "w-full rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-base text-white placeholder-zinc-500 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

export default function OwnerProfilePage() {
  const { update: updateSession } = useSession();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/owner/profile", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        const name = (data.name ?? "").trim();
        const parts = name ? name.split(/\s+/) : [];
        setFirstName(parts[0] ?? "");
        setLastName(parts.slice(1).join(" ") ?? "");
        setPhoneNumber(formatPhone(data.phoneNumber ?? ""));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setSaving(true);
    try {
      const name = `${firstName.trim()} ${lastName.trim()}`.trim();
      if (!name) {
        setError("Name is required");
        setSaving(false);
        return;
      }
      const res = await fetch("/api/owner/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phoneNumber: parsePhone(phoneNumber),
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update");
        return;
      }
      setSuccess(true);
      updateSession?.();
    } catch {
      setError("Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090b] px-4 py-8">
        <div className="mx-auto max-w-md space-y-6">
          <Link
            href="/owner/settings"
            className="inline-flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
          >
            ← Return to Settings
          </Link>
          <h1 className="text-lg font-semibold text-white">Edit profile</h1>
          <Spinner />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] px-4 py-8">
      <div className="mx-auto max-w-md space-y-6">
        <Link
          href="/owner/settings"
          className="inline-flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
        >
          ← Return to Settings
        </Link>
        <h1 className="text-lg font-semibold text-white">Edit profile</h1>

        <Card>
          <p className="mb-4 text-sm text-zinc-400">
            Update your name and phone number.
          </p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-500">First name</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className={inputClass}
                placeholder="First name"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-500">Last name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className={inputClass}
                placeholder="Last name"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-500">Phone number</label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(formatPhoneInput(e.target.value))}
                className={inputClass}
                placeholder="(555) 123-4567"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-zinc-300"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            {error && <ErrorMessage className="mt-2 text-sm">{error}</ErrorMessage>}
            {success && (
              <p className="mt-2 text-sm text-white">Saved. Your profile has been updated.</p>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}
