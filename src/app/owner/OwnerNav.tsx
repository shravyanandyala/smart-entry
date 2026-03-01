"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function OwnerNav() {
  const pathname = usePathname();
  const isDashboard = pathname === "/owner" || pathname === "/owner/";
  const isSettings = pathname === "/owner/settings";

  return (
    <div className="flex items-center gap-1">
      <Link
        href="/owner"
        className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
          isDashboard
            ? "bg-zinc-800 text-white"
            : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
        }`}
      >
        Dashboard
      </Link>
      <Link
        href="/owner/settings"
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
