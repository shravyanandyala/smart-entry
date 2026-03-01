"use client";

import { useState, useEffect, useCallback } from "react";
import { PersonIcon } from "@/components/icons";
import type { VisitWithApartment } from "@/lib/types";
import type { ApartmentWithResidents } from "@/lib/types";
import type { EntryLog } from "@/lib/types";
import Image from "next/image";
import { Spinner } from "@/components/Spinner";

type VisitResponse = {
  visits: VisitWithApartment[];
  apartments: ApartmentWithResidents[];
};

type EntryResponse = {
  entries: EntryLog[];
  apartments: ApartmentWithResidents[];
};

function photoDisplayUrl(visitId: string): string {
  return `/api/visits/photo?visitId=${encodeURIComponent(visitId)}`;
}

function hasVisitPhoto(visit: { photo_blob_url?: string | null }): boolean {
  const p = (visit.photo_blob_url ?? "").trim();
  return p.length > 0 && p.includes("visits/");
}

function PhotoThumb({
  url,
  alt,
  onExpand,
  size = "h-10 w-10",
}: {
  url: string;
  alt: string;
  onExpand: () => void;
  size?: string;
}) {
  const [errored, setErrored] = useState(false);
  const showPlaceholder = !url || errored;
  const px = size === "h-14 w-14" ? 56 : 40;
  const placeholder = (
    <div className={`flex ${size} items-center justify-center rounded-md border border-zinc-800 bg-zinc-900`}>
      <PersonIcon size="h-5 w-5" className="text-zinc-400" />
    </div>
  );
  if (showPlaceholder) return placeholder;
  return (
    <button onClick={onExpand} className="block">
      <Image
        src={url}
        alt={alt}
        width={px}
        height={px}
        className={`${size} rounded-md border border-zinc-800 object-cover`}
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        onError={() => setErrored(true)}
        unoptimized
      />
    </button>
  );
}

type Tab = "visitors" | "residents";

export default function AdminLogsPage() {
  const [tab, setTab] = useState<Tab>("visitors");
  const [visits, setVisits] = useState<VisitWithApartment[]>([]);
  const [entries, setEntries] = useState<EntryLog[]>([]);
  const [apartments, setApartments] = useState<ApartmentWithResidents[]>([]);
  const [loading, setLoading] = useState(true);
  const [apartmentFilter, setApartmentFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [photoModal, setPhotoModal] = useState<string | null>(null);

  const fetchVisits = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (apartmentFilter) params.set("apartmentId", apartmentFilter);
      if (statusFilter) params.set("status", statusFilter);
      const res = await fetch(`/api/admin/visits?${params.toString()}`);
      if (res.ok) {
        const data: VisitResponse = await res.json();
        setVisits(data.visits);
        setApartments(data.apartments);
      }
    } finally {
      setLoading(false);
    }
  }, [apartmentFilter, statusFilter]);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (apartmentFilter) params.set("apartmentId", apartmentFilter);
      const res = await fetch(`/api/admin/entry-logs?${params.toString()}`);
      if (res.ok) {
        const data: EntryResponse = await res.json();
        setEntries(data.entries);
        setApartments(data.apartments);
      }
    } finally {
      setLoading(false);
    }
  }, [apartmentFilter]);

  useEffect(() => {
    if (tab === "visitors") {
      fetchVisits();
    } else {
      fetchEntries();
    }
  }, [tab, fetchVisits, fetchEntries]);

  function statusBadge(status: VisitWithApartment["status"]) {
    const classes = {
      pending: "bg-zinc-800 text-zinc-300",
      unlocked: "bg-zinc-800 text-white",
      denied: "bg-zinc-800 text-zinc-500",
      expired: "bg-zinc-800/50 text-zinc-600",
    };
    return (
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-medium ${classes[status]}`}
      >
        {status}
      </span>
    );
  }

  function actorTypeBadge(actorType: "resident" | "guest" | "owner") {
    const classes =
      actorType === "resident"
        ? "bg-zinc-800 text-white"
        : actorType === "owner"
          ? "bg-zinc-700 text-amber-200"
          : "bg-zinc-800 text-zinc-400";
    return (
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classes}`}>
        {actorType}
      </span>
    );
  }

  function formatDate(iso: string) {
    const d = new Date(iso);
    return d.toLocaleString();
  }

  function getApartmentName(apartmentId: string | null) {
    if (!apartmentId) return "—";
    const apt = apartments.find((a) => a.id === apartmentId);
    return apt ? apt.display_name || apt.unit_number : "—";
  }

  const selectClass =
    "rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

  const tabClass = (t: Tab) =>
    `px-4 py-2 text-sm font-medium rounded-md transition-colors ${
      tab === t
        ? "bg-zinc-800 text-white"
        : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50"
    }`;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-white">Entry Logs</h1>

      <div className="flex gap-2">
        <button className={tabClass("visitors")} onClick={() => setTab("visitors")}>
          Visitor Logs
        </button>
        <button className={tabClass("residents")} onClick={() => setTab("residents")}>
          Resident Entry
        </button>
      </div>

      <div className="flex flex-wrap gap-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-500">
            Apartment
          </label>
          <select
            value={apartmentFilter}
            onChange={(e) => setApartmentFilter(e.target.value)}
            className={selectClass}
          >
            <option value="">All</option>
            {apartments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.display_name || a.unit_number}
              </option>
            ))}
          </select>
        </div>
        {tab === "visitors" && (
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-500">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={selectClass}
            >
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="unlocked">Unlocked</option>
              <option value="denied">Denied</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Spinner />
        </div>
      ) : tab === "visitors" ? (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-zinc-800 sm:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-800">
                <thead>
                  <tr className="bg-zinc-900/50">
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Photo
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Visitor
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Message
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Apartment
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Status
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Time
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {visits.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-12 text-center text-sm text-zinc-600"
                      >
                        No visits found
                      </td>
                    </tr>
                  ) : (
                    visits.map((visit) => (
                      <tr
                        key={visit.id}
                        className="transition-colors hover:bg-zinc-900/50"
                      >
                        <td className="whitespace-nowrap px-5 py-3">
                          <PhotoThumb
                            url={hasVisitPhoto(visit) ? photoDisplayUrl(visit.id) : ""}
                            alt={visit.visitor_name}
                            onExpand={() =>
                              hasVisitPhoto(visit) && setPhotoModal(photoDisplayUrl(visit.id))
                            }
                          />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-white">
                          {visit.visitor_name}
                        </td>
                        <td className="max-w-xs truncate px-5 py-3 text-sm text-zinc-400">
                          {visit.visitor_message}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-zinc-400">
                          {visit.display_name || visit.unit_number}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-col gap-0.5">
                            {statusBadge(visit.status)}
                            {visit.responded_by && (
                              <span className="text-xs text-zinc-500">
                                by {visit.responded_by}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-zinc-600">
                          {formatDate(visit.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-3 sm:hidden">
            {visits.map((visit) => (
              <div
                key={visit.id}
                className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4"
              >
                <div className="flex gap-3">
                  <PhotoThumb
                    url={hasVisitPhoto(visit) ? photoDisplayUrl(visit.id) : ""}
                    alt={visit.visitor_name}
                    onExpand={() =>
                      hasVisitPhoto(visit) && setPhotoModal(photoDisplayUrl(visit.id))
                    }
                    size="h-14 w-14"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">
                      {visit.visitor_name}{visit.visitor_message?.trim() ? ` - ${visit.visitor_message.trim()}` : ""}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {visit.display_name || visit.unit_number}
                    </p>
                    <div className="mt-2 flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        {statusBadge(visit.status)}
                        <span className="text-xs text-zinc-600">
                          {formatDate(visit.created_at)}
                        </span>
                      </div>
                      {visit.responded_by && (
                        <span className="text-xs text-zinc-500">
                          by {visit.responded_by}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-zinc-800 sm:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-800">
                <thead>
                  <tr className="bg-zinc-900/50">
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Name
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Type
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Apartment
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Time
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {entries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-12 text-center text-sm text-zinc-600"
                      >
                        No entries found
                      </td>
                    </tr>
                  ) : (
                    entries.map((entry) => (
                      <tr
                        key={entry.id}
                        className="transition-colors hover:bg-zinc-900/50"
                      >
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-white">
                          {entry.actor_name}
                        </td>
                        <td className="px-5 py-3">
                          {actorTypeBadge(entry.actor_type)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-zinc-400">
                          {getApartmentName(entry.apartment_id)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-zinc-600">
                          {formatDate(entry.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-3 sm:hidden">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">
                    {entry.actor_name}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {getApartmentName(entry.apartment_id)}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    {actorTypeBadge(entry.actor_type)}
                    <span className="text-xs text-zinc-600">
                      {formatDate(entry.created_at)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {photoModal && photoModal.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setPhotoModal(null)}
        >
          <Image
            src={photoModal}
            alt="Visitor"
            width={800}
            height={600}
            className="max-h-[90vh] max-w-[90vw] rounded-lg border border-zinc-800 object-contain"
            referrerPolicy="no-referrer"
            crossOrigin="anonymous"
            onClick={(e) => e.stopPropagation()}
            unoptimized
          />
        </div>
      )}
    </div>
  );
}
