"use client";

import Link from "next/link";
import { useState } from "react";

/** 16px font prevents iOS from zooming on focus. */
const inputClass =
  "w-full rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-base text-white placeholder-zinc-500 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

export type ChangePinFormProps = {
  apiUrl: string;
  backHref: string;
  backLabel: string;
  credentials?: RequestCredentials;
};

export function ChangePinForm({
  apiUrl,
  backHref,
  backLabel,
  credentials = "same-origin",
}: ChangePinFormProps) {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const isValidPin = (p: string) => /^\d{6}$/.test(p.trim());

  async function handleUpdatePin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (!isValidPin(currentPin)) {
      setError("PIN must be 6 digits (numbers only).");
      return;
    }
    if (!isValidPin(newPin)) {
      setError("New PIN must be 6 digits (numbers only).");
      return;
    }
    if (newPin !== confirmPin) {
      setError("New PIN and confirm PIN do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(apiUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPin: currentPin.trim(),
          newPin: newPin.trim(),
        }),
        credentials,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update PIN");
        return;
      }
      setSuccess(true);
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
      >
        ← {backLabel}
      </Link>
      <h1 className="text-lg font-semibold text-white">Change PIN</h1>

      <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-5">
        <p className="mb-2 text-sm text-zinc-400">
          Enter your current PIN and choose a new one. You&apos;ll use the new PIN to sign in next time.
        </p>
        <p className="mb-4 text-xs text-zinc-500">
          PIN must be 6 digits (numbers only).
        </p>
        <form onSubmit={handleUpdatePin} className="space-y-3">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            placeholder="Current PIN (6 digits)"
            value={currentPin}
            onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={inputClass}
          />
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            placeholder="New PIN (6 digits)"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={inputClass}
          />
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            placeholder="Confirm new PIN (6 digits)"
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={inputClass}
          />
          <button
            type="submit"
            disabled={
              loading ||
              !currentPin.trim() ||
              !newPin.trim() ||
              !confirmPin.trim()
            }
            className="rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-600"
          >
            {loading ? "Updating..." : "Update PIN"}
          </button>
        </form>
        {error && (
          <p className="mt-3 text-sm text-zinc-400">{error}</p>
        )}
        {success && (
          <p className="mt-3 text-sm text-white">
            PIN updated. Use your new PIN next time you sign in.
          </p>
        )}
      </div>
    </div>
  );
}
