"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { BellIcon } from "@/components/icons";
import { Card } from "@/components/Card";
import { ErrorMessage } from "@/components/ErrorMessage";
import { useState, useEffect, useCallback } from "react";

export default function ResidentSettingsPage() {
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushStatusLoaded, setPushStatusLoaded] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [showEnabledPopup, setShowEnabledPopup] = useState(false);

  const fetchPushStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/resident/push-subscription");
      if (res.ok) {
        const data = await res.json();
        setPushEnabled(data.enabled ?? false);
      }
    } catch {
      setPushEnabled(false);
    } finally {
      setPushStatusLoaded(true);
    }
  }, []);

  useEffect(() => {
    fetchPushStatus();
  }, [fetchPushStatus]);

  useEffect(() => {
    if (!showEnabledPopup) return;
    const t = setTimeout(() => setShowEnabledPopup(false), 2500);
    return () => clearTimeout(t);
  }, [showEnabledPopup]);

  async function handlePushEnable() {
    setPushLoading(true);
    setPushError(null);
    try {
      if (typeof window === "undefined") return;
      if (!window.isSecureContext) {
        setPushError("Push requires HTTPS.");
        return;
      }
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
        const isStandalone = (navigator as { standalone?: boolean }).standalone === true;
        if (isIOS && !isStandalone) {
          setPushError("On iPhone/iPad, add to Home Screen first, then open from there and enable.");
        } else {
          setPushError("Push isn't supported in this browser.");
        }
        return;
      }
      if (!("PushManager" in window)) {
        setPushError("Push isn't supported in this browser.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushError("Permission denied");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const vapidRes = await fetch("/api/push/vapid-public", { cache: "no-store" });
      if (!vapidRes.ok) {
        const d = await vapidRes.json().catch(() => ({}));
        setPushError(d.error || "Push not configured");
        return;
      }
      const { publicKey } = await vapidRes.json();
      const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
      const base64 = (publicKey + padding).replace(/-/g, "+").replace(/_/g, "/");
      const keyBuf = new Uint8Array(
        atob(base64)
          .split("")
          .map((c) => c.charCodeAt(0))
      );
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBuf,
      });
      const subJson = sub.toJSON();
      const res = await fetch("/api/resident/push-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setPushError(d.error || "Failed to save subscription");
        return;
      }
      setPushEnabled(true);
      setPushError(null);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(50);
      }
      setShowEnabledPopup(true);
    } catch (err) {
      setPushError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPushLoading(false);
    }
  }

  async function handlePushDisconnect() {
    setPushLoading(true);
    setPushError(null);
    try {
      const res = await fetch("/api/resident/push-subscription", { method: "DELETE" });
      if (res.ok) setPushEnabled(false);
    } catch {
      setPushError("Something went wrong");
    } finally {
      setPushLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-lg font-semibold text-white">Settings</h1>

      {/* Push Notifications */}
      <Card>
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800">
            <BellIcon size="h-5 w-5" className="text-zinc-300" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white">Push Notifications</p>
            <p className="mt-1 text-xs text-zinc-500">
              {!pushStatusLoaded ? "Loading…" : pushEnabled ? "Visitor alerts are enabled." : "Get notified when someone rings."}
            </p>
          </div>
          {pushEnabled && pushStatusLoaded && (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-700">
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
          )}
        </div>
        {pushStatusLoaded && (
          <div className="mt-4 flex justify-start">
            {pushEnabled ? (
              <button
                onClick={handlePushDisconnect}
                disabled={pushLoading}
                className="rounded-md border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white disabled:text-zinc-700"
              >
                {pushLoading ? "..." : "Disable"}
              </button>
            ) : (
              <button
                onClick={handlePushEnable}
                disabled={pushLoading}
                className="rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-600"
              >
                {pushLoading ? "Enabling..." : "Enable"}
              </button>
            )}
          </div>
        )}
        {pushError && (
          <ErrorMessage className="mt-3 text-xs">{pushError}</ErrorMessage>
        )}
      </Card>

      {/* Profile / Contact info */}
      <Card>
        <h2 className="text-sm font-medium text-white">Profile</h2>
        <p className="mt-1 text-xs text-zinc-500">Update your name and phone number.</p>
        <Link
          href="/resident/profile"
          className="mt-4 inline-block rounded-md border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
        >
          Edit profile
        </Link>
      </Card>

      {/* Change PIN */}
      <Card>
        <h2 className="text-sm font-medium text-white">Change PIN</h2>
        <p className="mt-1 text-xs text-zinc-500">Use a 6-digit PIN to sign in.</p>
        <Link
          href="/resident/pin"
          className="mt-4 inline-block rounded-md border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
        >
          Change PIN
        </Link>
      </Card>

      {/* Sign out */}
      <div className="pt-4">
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/resident/login" })}
          className="w-full rounded-lg bg-blue-700 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-600"
        >
          Sign out
        </button>
      </div>

      {/* Notifications enabled popup */}
      {showEnabledPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setShowEnabledPopup(false)}
          role="dialog"
          aria-live="polite"
          aria-label="Notifications enabled"
        >
          <div
            className="flex flex-col items-center gap-4 rounded-2xl border border-zinc-700 bg-zinc-900 px-8 py-8 shadow-xl [animation:scale-in_0.3s_ease-out]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white bg-zinc-800">
              <svg viewBox="0 0 24 24" className="h-8 w-8 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <p className="text-lg font-semibold text-white">Notifications enabled</p>
            <p className="text-sm text-zinc-400">You&apos;ll get alerts when someone rings.</p>
          </div>
        </div>
      )}
    </div>
  );
}
