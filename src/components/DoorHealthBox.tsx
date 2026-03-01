"use client";

import { Card } from "@/components/Card";
import { useCallback, useEffect, useState } from "react";

export interface DoorHealth {
  status: "ok" | "error" | "unknown";
  lastError: string | null;
  lastErrorAt: string | null;
  lastOkAt: string | null;
}

export function DoorHealthBox({ apiUrl }: { apiUrl: string }) {
  const [status, setStatus] = useState<DoorHealth | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(apiUrl, { credentials: "include" });
      if (!res.ok) return;
      const data: DoorHealth = await res.json();
      setStatus(data);
    } catch {
      setStatus({ status: "unknown", lastError: null, lastErrorAt: null, lastOkAt: null });
    } finally {
      setRefreshing(false);
    }
  }, [apiUrl]);

  /** POST to check the Shelly device directly, then update status from response. */
  const checkDevice = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) return;
      const data: DoorHealth = await res.json();
      setStatus(data);
    } catch {
      setStatus({ status: "unknown", lastError: null, lastErrorAt: null, lastOkAt: null });
    } finally {
      setRefreshing(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 60_000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  if (status === null) {
    return (
      <Card>
        <p className="text-sm text-zinc-500">Door Health</p>
        <div className="mt-1 h-6 w-24 animate-pulse rounded bg-zinc-800" />
      </Card>
    );
  }

  const statusLabel = status.status === "ok" ? "OK" : status.status === "error" ? "Error" : "Unknown";
  const statusColor =
    status.status === "ok"
      ? "text-emerald-400"
      : status.status === "error"
        ? "text-amber-400"
        : "text-zinc-500";

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-zinc-500">Door Health</p>
        <button
          type="button"
          onClick={checkDevice}
          disabled={refreshing}
          aria-label={refreshing ? "Refreshing" : "Refresh"}
          className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-zinc-400"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 15 15"
            fill="currentColor"
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            style={refreshing ? { animationDirection: "" } : undefined}
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M14 7.5C14 3.91015 11.0899 1 7.5 1V0C11.6421 0 15 3.35786 15 7.5C15 9.6733 14.0751 11.6308 12.599 13H15V14H11V10H12V12.1905C13.2333 11.007 14 9.34315 14 7.5ZM2.40095 2H0V1H4V5H3V2.80955C1.76671 3.993 1 5.65685 1 7.5C1 11.0899 3.91015 14 7.5 14V15C3.35786 15 0 11.6421 0 7.5C0 5.3267 0.924851 3.36918 2.40095 2Z"
            />
          </svg>
        </button>
      </div>
      <p className={`mt-1 text-lg font-semibold ${statusColor}`}>{statusLabel}</p>
      {status.status === "error" && status.lastError && (
        <p className="mt-2 text-xs text-zinc-400" title={status.lastError}>
          {status.lastError.length > 80 ? `${status.lastError.slice(0, 77)}...` : status.lastError}
        </p>
      )}
      {status.lastErrorAt && (
        <p className="mt-1 text-xs text-zinc-600">
          Last error: {new Date(status.lastErrorAt).toLocaleString()}
        </p>
      )}
      {status.status === "ok" && status.lastOkAt && (
        <p className="mt-1 text-xs text-zinc-600">
          Last success: {new Date(status.lastOkAt).toLocaleString()}
        </p>
      )}
    </Card>
  );
}
