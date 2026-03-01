/** PUT: Owner change PIN. Body: { currentPin, newPin }. Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import { setOwnerPin } from "@/lib/db";
import { hashPin, verifyPin, isValidPinFormat } from "@/lib/pin";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function PUT(request: Request) {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { owner } = result;

    const ip = getClientIp(request);
    const { limited } = rateLimit(`owner:pin:${ip}`, 10, 60_000);
    if (limited) {
      return NextResponse.json({ error: "Too many attempts. Please wait." }, { status: 429 });
    }

    const body = await request.json();
    const { currentPin, newPin } = body as {
      currentPin: string;
      newPin: string;
    };

    if (!currentPin?.trim() || !newPin?.trim()) {
      return NextResponse.json(
        { error: "Current PIN and new PIN are required" },
        { status: 400 }
      );
    }

    if (!isValidPinFormat(currentPin.trim())) {
      return NextResponse.json(
        { error: "PIN must be 6 digits (numbers only)." },
        { status: 400 }
      );
    }
    if (!isValidPinFormat(newPin.trim())) {
      return NextResponse.json(
        { error: "New PIN must be 6 digits (numbers only)." },
        { status: 400 }
      );
    }

    if (!owner.pin_hash) {
      return NextResponse.json(
        { error: "No PIN set. Ask the admin to set one." },
        { status: 400 }
      );
    }

    const pinValid = await verifyPin(currentPin.trim(), owner.pin_hash);
    if (!pinValid) {
      return NextResponse.json(
        { error: "Current PIN is incorrect" },
        { status: 401 }
      );
    }

    const newHash = await hashPin(newPin.trim());
    await setOwnerPin(owner.id, newHash);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PUT /api/owner/pin error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
