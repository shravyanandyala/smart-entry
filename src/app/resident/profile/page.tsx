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

export default function ResidentProfilePage() {
  const { update: updateSession } = useSession();
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/resident/profile");
      if (res.ok) {
        const data = await res.json();
        setName(data.name ?? "");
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
      const res = await fetch("/api/resident/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phoneNumber: parsePhone(phoneNumber),
        }),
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
      <div className="space-y-6">
        <Link
          href="/resident/settings"
          className="inline-flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
        >
          ← Return to Settings
        </Link>
        <h1 className="text-lg font-semibold text-white">Edit profile</h1>
          <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/resident/settings"
        className="inline-flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
      >
        ← Return to Settings
      </Link>
      <h1 className="text-lg font-semibold text-white">Edit profile</h1>

      <Card>
        <p className="mb-4 text-sm text-zinc-400">
          Update your name and phone number. This is used for visitor contact and push notifications.
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-500">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Your name"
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
            <p className="mt-2 text-sm text-white">Saved. Your contact info has been updated.</p>
          )}
        </form>
      </Card>
    </div>
  );
}
