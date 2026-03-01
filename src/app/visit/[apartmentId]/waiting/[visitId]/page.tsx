"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BellIcon, LockIcon } from "@/components/icons";
import { Spinner } from "@/components/Spinner";

type VisitStatus = "pending" | "unlocked" | "denied" | "expired";

export default function WaitingPage({
  params,
}: {
  params: Promise<{ apartmentId: string; visitId: string }>;
}) {
  const { apartmentId, visitId } = use(params);
  const searchParams = useSearchParams();
  const statusToken = searchParams.get("token");
  const notified = searchParams.get("notified") === "true";
  const contactHints = searchParams.get("contacts")?.split(",").filter(Boolean) ?? [];
  const [status, setStatus] = useState<VisitStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!statusToken) return;
    if (status === "unlocked" || status === "denied" || status === "expired") {
      return;
    }

    const fetchStatus = async () => {
      try {
        const res = await fetch(`/api/visits/${visitId}/status?token=${encodeURIComponent(statusToken)}`);
        if (!res.ok) {
          setError("Could not check status");
          return;
        }
        const data = await res.json();
        setStatus(data.status);
      } catch {
        setError("Could not check status");
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => clearInterval(interval);
  }, [visitId, status, statusToken]);

  if (!statusToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090b] px-6">
        <p className="text-zinc-500">Missing access token</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090b] px-6">
        <p className="text-zinc-500">{error}</p>
      </div>
    );
  }

  if (status === null) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#09090b] px-6">
        <Spinner size="lg" />
        <p className="text-zinc-500">Loading...</p>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-10 bg-[#09090b] px-6">
        <div className="relative flex h-28 w-28 items-center justify-center">
          <span
            className="absolute h-20 w-20 rounded-full border border-zinc-600 [animation:pulse-ring_1.5s_ease-out_infinite]"
            aria-hidden
          />
          <span
            className="absolute h-20 w-20 rounded-full border border-zinc-700 [animation:pulse-ring-2_1.5s_ease-out_infinite_0.3s]"
            aria-hidden
          />
          <span
            className="absolute h-20 w-20 rounded-full border border-zinc-800 [animation:pulse-ring-3_1.5s_ease-out_infinite_0.6s]"
            aria-hidden
          />
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-lg text-zinc-400">
            <BellIcon size="h-6 w-6" className="text-zinc-400" aria-hidden />
          </span>
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <h2 className="text-lg font-semibold text-white">
            Waiting for response
          </h2>
          {notified ? (
            <p className="text-sm text-zinc-500">The resident has been notified</p>
          ) : (
            <div className="space-y-1.5">
              <p className="text-sm text-zinc-500">
                Please contact the resident to unlock the door
              </p>
              {contactHints.map((phone, i) => (
                <p key={i} className="text-sm font-medium text-zinc-300">
                  {phone}
                </p>
              ))}
            </div>
          )}
        </div>
        {notified && (
          <div className="flex gap-1.5">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-500" />
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-500 [animation-delay:200ms]" />
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-500 [animation-delay:400ms]" />
          </div>
        )}
      </div>
    );
  }

  if (status === "unlocked") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-[#09090b] px-6">
        <div
          className="flex h-24 w-24 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 [animation:scale-in_0.3s_ease-out]"
          aria-hidden
        >
          <LockIcon size="h-10 w-10" className="text-white" />
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <h2 className="text-xl font-semibold text-white">
            Door is unlocked
          </h2>
          <p className="max-w-xs text-sm text-zinc-500">
            Please enter now — the door locks automatically after 5 seconds
          </p>
        </div>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-[#09090b] px-6">
        <div className="flex h-24 w-24 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-10 w-10 text-zinc-400">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <h2 className="text-xl font-semibold text-white">
            Entry was denied
          </h2>
          <p className="text-sm text-zinc-500">Try calling the resident directly</p>
        </div>
        <Link
          href="/"
          className="rounded-lg border border-zinc-700 px-6 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
        >
          Back to directory
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-[#09090b] px-6">
      <div className="flex h-24 w-24 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-10 w-10 text-zinc-400">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      </div>
      <div className="flex flex-col items-center gap-2 text-center">
        <h2 className="text-xl font-semibold text-zinc-300">
          No response received
        </h2>
        <p className="text-sm text-zinc-600">
          The request may have timed out. Try again.
        </p>
      </div>
      <a
        href={`/visit/${apartmentId}`}
        className="rounded-lg border border-zinc-700 px-6 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
      >
        Try again
      </a>
    </div>
  );
}
