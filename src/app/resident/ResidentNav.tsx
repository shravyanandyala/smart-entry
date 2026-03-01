"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function ResidentNav() {
  const pathname = usePathname();
  const isDashboard = pathname === "/resident" || pathname === "/resident/";
  const isSettings = pathname === "/resident/settings";

  return (
    <div className="flex items-center gap-1">
      <Link
        href="/resident"
        className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
          isDashboard
            ? "bg-zinc-800 text-white"
            : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
        }`}
      >
        Dashboard
      </Link>
      <Link
        href="/resident/settings"
        className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
          isSettings
            ? "bg-zinc-800 text-white"
            : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
        }`}
      >
        Settings
      </Link>
    </div>
  );
}
