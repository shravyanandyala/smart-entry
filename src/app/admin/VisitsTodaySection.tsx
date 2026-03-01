"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { VisitWithApartment } from "@/lib/types";

export function VisitsTodaySection() {
  const [visits, setVisits] = useState<VisitWithApartment[] | null>(null);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const params = new URLSearchParams({ timezone: tz, limit: "20" });
    fetch(`/api/admin/visits-today?${params.toString()}`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : []))
      .then(setVisits)
      .catch(() => setVisits([]));
  }, []);

  if (visits === null) {
    return (
      <div className="col-span-full overflow-hidden rounded-lg border border-zinc-800">
        <div className="border-b border-zinc-800 px-5 py-3">
          <h2 className="text-sm font-medium text-white">No visits today</h2>
        </div>
        <div className="flex justify-center px-5 py-8">
          <div className="h-6 w-24 animate-pulse rounded bg-zinc-800" />
        </div>
        <div className="border-t border-zinc-800 px-5 py-3">
          <Link
            href="/admin/logs"
            className="text-sm text-zinc-400 transition-colors hover:text-white"
          >
            View all logs &rarr;
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="col-span-full overflow-hidden rounded-lg border border-zinc-800">
      <div className="border-b border-zinc-800 px-5 py-3">
        <h2 className="text-sm font-medium text-white">{visits.length} visit{visits.length === 1 ? "" : "s"} today</h2>
      </div>
      <div className="divide-y divide-zinc-800">
        {visits.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-zinc-600">
            No visits today
          </div>
        ) : (
          visits.map((visit) => (
            <div
              key={visit.id}
              className="flex items-center justify-between px-5 py-3"
            >
              <div>
                <p className="text-sm font-medium text-white">
                  {visit.visitor_name}
                  {visit.visitor_message?.trim()
                    ? ` - ${visit.visitor_message.trim()}`
                    : ""}
                </p>
                <p className="text-xs text-zinc-500">
                  {visit.display_name || visit.unit_number}
                </p>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  visit.status === "pending"
                    ? "bg-zinc-800 text-zinc-300"
                    : visit.status === "unlocked"
                      ? "bg-zinc-800 text-white"
                      : visit.status === "denied"
                        ? "bg-zinc-800 text-zinc-500"
                        : "bg-zinc-800/50 text-zinc-600"
                }`}
              >
                {visit.status}
              </span>
            </div>
          ))
        )}
      </div>
      <div className="border-t border-zinc-800 px-5 py-3">
        <Link
          href="/admin/logs"
          className="text-sm text-zinc-400 transition-colors hover:text-white"
        >
          View all logs &rarr;
        </Link>
      </div>
    </div>
  );
}
