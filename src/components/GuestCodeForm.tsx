"use client";

import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/Card";

const inputClass =
  "rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

export interface GuestCodeFormProps {
  /** Called with name and expiresAt (ISO string). Return { pin } on success or null. */
  onSubmit: (name: string, expiresAt: string) => Promise<{ pin: string } | null>;
  /** Called after successful add (e.g. to refetch list). */
  onSuccess?: () => void;
  /** Currently displayed new PIN (shown above form). */
  newPin: string | null;
  /** Called after clearNewPinAfterMs to clear the displayed PIN. */
  onClearNewPin?: () => void;
  /** Ms after which to call onClearNewPin. Default 15000. */
  clearNewPinAfterMs?: number;
  namePlaceholder?: string;
  submitLabel?: string;
  /** Card title above form, e.g. "Add temporary access". */
  formTitle?: string;
  /** Short description below title. */
  description?: string;
  /** Message shown when newPin is set. Default includes the PIN. */
  newPinMessage?: React.ReactNode;
  nameInputId?: string;
  expiresInputId?: string;
}

export function GuestCodeForm({
  onSubmit,
  onSuccess,
  newPin,
  onClearNewPin,
  clearNewPinAfterMs = 15000,
  namePlaceholder = "Guest name",
  submitLabel = "Add guest",
  formTitle,
  description,
  newPinMessage,
  nameInputId,
  expiresInputId,
}: GuestCodeFormProps) {
  const [name, setName] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [adding, setAdding] = useState(false);
  const expiresAtInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!newPin || clearNewPinAfterMs <= 0 || !onClearNewPin) return;
    const t = setTimeout(onClearNewPin, clearNewPinAfterMs);
    return () => clearTimeout(t);
  }, [newPin, clearNewPinAfterMs, onClearNewPin]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !expiresAt) return;
    setAdding(true);
    try {
      const result = await onSubmit(trimmed, expiresAt);
      if (result != null) {
        setName("");
        setExpiresAt("");
        onSuccess?.();
      }
    } finally {
      setAdding(false);
    }
  }

  return (
    <Card className={description || formTitle ? "" : undefined}>
      {formTitle && (
        <h2 className="mb-4 text-sm font-medium text-zinc-400">{formTitle}</h2>
      )}
      {description && (
        <p className="mb-4 text-xs text-zinc-500">{description}</p>
      )}
      {newPin && (
        <p className="mb-3 rounded bg-zinc-800 px-3 py-2 text-sm text-white">
          {newPinMessage ?? (
            <>
              New guest PIN: <strong className="font-mono">{newPin}</strong> — copy and share. It won&apos;t be shown again.
            </>
          )}
        </p>
      )}
      <form onSubmit={handleSubmit} className="flex flex-wrap gap-3">
        <input
          id={nameInputId}
          type="text"
          placeholder={namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          required
          aria-label={namePlaceholder}
        />
        <div className="relative flex min-h-[42px] min-w-[12rem] items-center">
          <input
            ref={expiresAtInputRef}
            id={expiresInputId}
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className={`${inputClass} w-full min-w-0 [color-scheme:dark] ${!expiresAt ? "opacity-0 absolute inset-0 w-full cursor-pointer" : ""}`}
            required
            aria-label="Expiration date and time"
          />
          {!expiresAt && (
            <button
              type="button"
              onClick={() => {
                expiresAtInputRef.current?.focus();
                if (typeof expiresAtInputRef.current?.showPicker === "function") {
                  expiresAtInputRef.current.showPicker();
                }
              }}
              className="absolute inset-0 flex cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm text-zinc-500 hover:text-zinc-400"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-zinc-500">
                <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                <line x1="16" x2="16" y1="2" y2="6" />
                <line x1="8" x2="8" y1="2" y2="6" />
                <line x1="3" x2="21" y1="10" y2="10" />
              </svg>
              <span>Pick date & time</span>
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={adding}
          className="rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-600"
        >
          {adding ? "Adding..." : submitLabel}
        </button>
      </form>
    </Card>
  );
}
