"use client";

import { useState, useEffect } from "react";
import { getCsrfToken, signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/Card";
import { ErrorMessage } from "@/components/ErrorMessage";
import { normalizePinToSixDigits } from "@/lib/pin";

export default function GuestLoginPage() {
  const searchParams = useSearchParams();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const err = searchParams.get("error");
    if (err === "CredentialsSignin") {
      setError("Invalid or expired PIN");
      window.history.replaceState({}, "", "/guest/login");
    } else if (err === "MissingCSRF" || err) {
      setError("Something went wrong. Please try again.");
      window.history.replaceState({}, "", "/guest/login");
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const pinSix = normalizePinToSixDigits(pin);
    if (!pinSix) {
      setError("Enter your PIN.");
      return;
    }
    setLoading(true);

    try {
      await getCsrfToken();
      await signIn("guest", {
        pin: pinSix,
        redirect: true,
        callbackUrl: "/guest",
      });
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4">
      <Card className="w-full max-w-sm rounded-xl p-8">
        <div className="mb-8 text-center">
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Guest Access
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            Enter your temporary PIN
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div>
            <label htmlFor="guestPin" className="mb-1.5 block text-sm font-medium text-zinc-400">
              PIN
            </label>
            <input
              id="guestPin"
              type="password"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required
              autoComplete="one-time-code"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3.5 text-center text-2xl tracking-[0.4em] text-white transition-colors focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
            />
          </div>
          <button
            type="submit"
            disabled={loading || pin.replace(/\D/g, "").length !== 6}
            className="w-full rounded-lg bg-white py-3 font-semibold text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-600"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </Card>
    </div>
  );
}
