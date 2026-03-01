/**
 * Validates that the current session is an owner. Use in owner API routes.
 */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getOwnerById } from "@/lib/db";
import type { Owner } from "@/lib/types";

type OwnerSession = { user: { id: string; name?: string | null } };

export type RequireOwnerResult =
  | { session: OwnerSession; owner: Owner }
  | { error: NextResponse };

export async function requireOwner(): Promise<RequireOwnerResult> {
  const session = await auth() as OwnerSession | null;
  if (!session?.user?.id || (session.user as { role?: string }).role !== "owner") {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const owner = await getOwnerById(session.user.id);
  if (!owner) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { session, owner };
}
