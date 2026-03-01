/** PUT: Resident change PIN. Body: { currentPin, newPin }. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import { setResidentPin } from "@/lib/db";
import { hashPin, verifyPin, isValidPinFormat } from "@/lib/pin";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function PUT(request: Request) {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { resident } = result;

    const ip = getClientIp(request);
    const { limited } = rateLimit(`resident:pin:${ip}`, 10, 60_000);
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

    if (!resident.pin_hash) {
      return NextResponse.json(
        { error: "No PIN set. Ask your admin to set one." },
        { status: 400 }
      );
    }

    const pinValid = await verifyPin(currentPin.trim(), resident.pin_hash);
    if (!pinValid) {
      return NextResponse.json(
        { error: "Current PIN is incorrect" },
        { status: 401 }
      );
    }

    const newHash = await hashPin(newPin.trim());
    await setResidentPin(resident.id, newHash);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PUT /api/resident/pin error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
