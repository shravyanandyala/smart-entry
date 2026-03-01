/**
 * Validates that the current session belongs to a resident who still exists
 * and is still associated with their apartment. Use in resident API routes
 * so that removed residents get 401 and are forced to re-login.
 */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getResidentById } from "@/lib/db";
import type { Resident } from "@/lib/types";

type ResidentSession = { user: { id: string; name?: string | null; apartmentId: string } };

export type RequireResidentResult =
  | { session: ResidentSession; resident: Resident }
  | { error: NextResponse };

export async function requireResident(): Promise<RequireResidentResult> {
  const session = await auth() as ResidentSession | null;
  if (!session?.user?.id || (session.user as { role?: string }).role !== "resident" || !session.user.apartmentId) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const resident = await getResidentById(session.user.id);
  if (!resident || resident.apartment_id !== session.user.apartmentId) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { session, resident };
}
