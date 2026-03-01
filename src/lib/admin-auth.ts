import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

/** Verify the current session is an authenticated admin. Returns session or error response. */
export async function requireAdmin() {
  const session = await auth();
  if (!session || session.user?.role !== "admin") {
    return { session: null as null, error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { session, error: null as null };
}
