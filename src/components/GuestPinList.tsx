"use client";

import { Spinner } from "@/components/Spinner";

export interface GuestPinItem {
  id: string;
  name: string;
  expires_at: string;
  created_by_name?: string | null;
  apartment_display?: string | null;
}

export interface GuestPinListProps {
  guests: GuestPinItem[];
  loading: boolean;
  onRevoke: (id: string) => void | Promise<void>;
  /** When set, the Revoke button for this guest shows "..." and is disabled. */
  revokingId?: string | null;
  revokeConfirmMessage?: string;
  emptyMessage?: string;
  /** Show "Created by ..." line (admin view). */
  showCreator?: boolean;
  /** Show Regenerate PIN button (admin only). */
  onRegeneratePin?: (id: string) => void | Promise<void>;
  regeneratedPin?: { guestId: string; pin: string } | null;
  regeneratingId?: string | null;
}

function isExpired(expiresAt: string): boolean {
  return new Date(expiresAt) < new Date();
}

export function GuestPinList({
  guests,
  loading,
  onRevoke,
  revokingId,
  revokeConfirmMessage = "Revoke this guest?",
  emptyMessage = "No guests yet.",
  showCreator = false,
  onRegeneratePin,
  regeneratedPin,
  regeneratingId,
}: GuestPinListProps) {
  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );
  }

  if (guests.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-600">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {guests.map((guest) => {
        const expired = isExpired(guest.expires_at);
        return (
          <div
            key={guest.id}
            className={`flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-3 ${expired ? "opacity-50" : ""}`}
          >
            <div>
              <p className="text-sm font-medium text-white">{guest.name}</p>
              <p className="text-xs text-zinc-300">
                {expired ? "Expired" : "Expires"}{" "}
                {new Date(guest.expires_at).toLocaleString()}
              </p>
              {showCreator && (
                <p className="text-xs text-zinc-300">
                  Created by{" "}
                  {guest.created_by_name
                    ? `${guest.created_by_name}${guest.apartment_display ? ` (${guest.apartment_display})` : ""}`
                    : "Admin"}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              {!expired && onRegeneratePin && regeneratedPin?.guestId === guest.id && (
                <span className="text-xs text-white">
                  New PIN: <strong className="font-mono">{regeneratedPin.pin}</strong>
                </span>
              )}
              {!expired && onRegeneratePin && (
                <button
                  type="button"
                  onClick={() => onRegeneratePin(guest.id)}
                  disabled={regeneratingId === guest.id}
                  className="text-xs text-zinc-400 transition-colors hover:text-white disabled:text-zinc-600"
                >
                  {regeneratingId === guest.id ? "..." : "Regenerate PIN"}
                </button>
              )}
              {!expired && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm(revokeConfirmMessage)) return;
                    await onRevoke(guest.id);
                  }}
                  disabled={revokingId === guest.id}
                  className="text-xs text-zinc-500 transition-colors hover:text-zinc-300 disabled:text-zinc-700"
                >
                  {revokingId === guest.id ? "..." : "Revoke"}
                </button>
              )}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  expired ? "bg-zinc-800/50 text-zinc-600" : "bg-zinc-800 text-white"
                }`}
              >
                {expired ? "expired" : "active"}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
