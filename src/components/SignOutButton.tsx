"use client";

import { signOut } from "next-auth/react";

export interface SignOutButtonProps {
  /** Redirect URL after sign out (e.g. "/resident/login", "/guest/login", "/admin/login") */
  callbackUrl: string;
  /** Use full width and left-aligned text (e.g. for admin sidebar) */
  fullWidth?: boolean;
}

export function SignOutButton({ callbackUrl, fullWidth }: SignOutButtonProps) {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl })}
      className={
        fullWidth
          ? "w-full shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm text-zinc-500 transition-colors hover:bg-zinc-800/50 hover:text-zinc-300"
          : "shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm text-zinc-500 transition-colors hover:bg-zinc-800/50 hover:text-zinc-300"
      }
    >
      Sign out
    </button>
  );
}
