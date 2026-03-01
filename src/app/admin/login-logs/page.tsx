"use client";

import { useState, useEffect, useCallback } from "react";
import { Spinner } from "@/components/Spinner";

interface LoginLogEntry {
  id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  ip_address: string | null;
  created_at: string;
}

export default function AdminLoginLogsPage() {
  const [logs, setLogs] = useState<LoginLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login-logs");
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  function roleBadge(role: string) {
    const classes: Record<string, string> = {
      admin: "bg-zinc-800 text-white",
      resident: "bg-zinc-800 text-zinc-300",
      guest: "bg-zinc-800 text-zinc-500",
      owner: "bg-zinc-800 text-zinc-400",
    };
    return (
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-medium ${classes[role] || "bg-zinc-800 text-zinc-400"}`}
      >
        {role}
      </span>
    );
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-white">Login Logs</h1>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Spinner />
        </div>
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
                      Role
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      IP Address
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-zinc-600">
                      Time
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {logs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-12 text-center text-sm text-zinc-600"
                      >
                        No login events recorded
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr
                        key={log.id}
                        className="transition-colors hover:bg-zinc-900/50"
                      >
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-white">
                          {log.user_name || log.user_id}
                        </td>
                        <td className="px-5 py-3">
                          {roleBadge(log.user_role)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-zinc-400">
                          {log.ip_address || "—"}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-sm text-zinc-600">
                          {formatDate(log.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-3 sm:hidden">
            {logs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800 p-12 text-center text-sm text-zinc-600">
                No login events recorded
              </div>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-white">
                      {log.user_name || log.user_id}
                    </p>
                    {roleBadge(log.user_role)}
                  </div>
                  <div className="mt-2 flex items-center gap-3 text-xs text-zinc-500">
                    {log.ip_address && <span>{log.ip_address}</span>}
                    <span>{formatDate(log.created_at)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
