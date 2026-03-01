/** POST: Regenerate resident PIN. Body: { residentId }. Returns { pin } once. Admin cannot set a custom PIN. Admin only. */
import { NextResponse } from "next/server";
import { setResidentPin } from "@/lib/db";
import { hashPin, generatePin } from "@/lib/pin";
import { requireAdmin } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const { residentId } = await request.json();

    if (!residentId) {
      return NextResponse.json(
        { error: "residentId is required" },
        { status: 400 }
      );
    }

    const pin = generatePin(6);
    const pinHash = await hashPin(pin);
    await setResidentPin(residentId, pinHash);

    return NextResponse.json({ pin });
  } catch (error) {
    console.error("POST /api/admin/residents/pin error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
