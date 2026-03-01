"use client";

import { useState, useEffect } from "react";
import { getCsrfToken, signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/Card";
import { ErrorMessage } from "@/components/ErrorMessage";
import { normalizePinToSixDigits } from "@/lib/pin";

const inputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-base text-white transition-colors placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

const pinInputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3.5 text-center text-2xl tracking-[0.4em] text-white transition-colors focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

export type NamePinLoginFormProps = {
  providerId: "resident" | "owner";
  callbackPath: string;
  title: string;
  subtitle: string;
  errorPath: string;
  signInLabel?: string;
  extraLink?: React.ReactNode;
};

export function NamePinLoginForm({
  providerId,
  callbackPath,
  title,
  subtitle,
  errorPath,
  signInLabel = "Sign In",
  extraLink,
}: NamePinLoginFormProps) {
  const searchParams = useSearchParams();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const err = searchParams.get("error");
    if (err === "CredentialsSignin") {
      setError("Invalid name or PIN");
      window.history.replaceState({}, "", errorPath);
    } else if (err === "MissingCSRF" || err) {
      setError("Something went wrong. Please try again.");
      window.history.replaceState({}, "", errorPath);
    }
  }, [searchParams, errorPath]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const first = firstName.trim().replace(/\s+/g, " ");
    const last = lastName.trim().replace(/\s+/g, " ");
    const pinSix = normalizePinToSixDigits(pin);
    if (!first || !last || !pinSix) {
      setError("Enter first name, last name, and PIN.");
      return;
    }
    setLoading(true);

    try {
      await getCsrfToken();
      await signIn(providerId, {
        firstName: first,
        lastName: last,
        pin: pinSix,
        redirect: true,
        callbackUrl: callbackPath,
      });
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const canSubmit =
    firstName.trim() &&
    lastName.trim() &&
    (pin.replace(/\D/g, "").length === 6);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4">
      <Card className="w-full max-w-sm rounded-xl p-8">
        <div className="mb-8 text-center">
          <h1 className="text-xl font-semibold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-2 text-sm text-zinc-500">{subtitle}</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div>
            <label
              htmlFor="firstName"
              className="mb-1.5 block text-sm font-medium text-zinc-400"
            >
              First name
            </label>
            <input
              id="firstName"
              type="text"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
              className={inputClass}
              placeholder="First name"
            />
          </div>
          <div>
            <label
              htmlFor="lastName"
              className="mb-1.5 block text-sm font-medium text-zinc-400"
            >
              Last name
            </label>
            <input
              id="lastName"
              type="text"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
              className={inputClass}
              placeholder="Last name"
            />
          </div>
          <div>
            <label
              htmlFor="pin"
              className="mb-1.5 block text-sm font-medium text-zinc-400"
            >
              PIN
            </label>
            <input
              id="pin"
              type="password"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              required
              autoComplete="one-time-code"
              className={pinInputClass}
            />
          </div>
          <button
            type="submit"
            disabled={loading || !canSubmit}
            className="w-full rounded-lg bg-white py-3 font-semibold text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-600"
          >
            {loading ? "Signing in..." : signInLabel}
          </button>
          {extraLink}
        </form>
      </Card>
    </div>
  );
}
