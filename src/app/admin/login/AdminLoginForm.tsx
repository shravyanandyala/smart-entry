"use client";

import { useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/Card";
import { ErrorMessage } from "@/components/ErrorMessage";

export function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const redirectingRef = useRef(false);
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/admin";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    redirectingRef.current = false;

    try {
      const timeoutMs = 20000;
      const result = await Promise.race([
        signIn("admin", {
          email,
          password,
          redirect: false,
          callbackUrl,
        }),
        new Promise<undefined>((_, reject) =>
          setTimeout(() => reject(new Error("timeout")), timeoutMs)
        ),
      ]).catch((err) => {
        if (err?.message === "timeout") return undefined;
        throw err;
      });

      if (result?.error) {
        setError("Invalid email or password");
        return;
      }

      if (result?.ok) {
        redirectingRef.current = true;
        window.location.href = callbackUrl;
        return;
      }

      if (!result) {
        setError("Sign-in is taking longer than usual. Please try again.");
      }
    } catch {
      setError("Something went wrong");
    } finally {
      if (!redirectingRef.current) {
        setLoading(false);
      }
    }
  }

  const canSubmit = email.trim() && password.trim();

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm rounded-xl p-8">
        <h1 className="mb-6 text-center text-xl font-semibold text-white">
          Admin Sign In
        </h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-zinc-400"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-white placeholder-zinc-600 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
            />
          </div>
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-zinc-400"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-white placeholder-zinc-600 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !canSubmit}
            className="w-full rounded-lg bg-white py-2.5 font-medium text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-600"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </Card>
    </div>
  );
}
