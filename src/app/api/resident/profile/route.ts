/** GET: Resident profile (name, phone). PUT: Update name and/or phone. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import { updateResidentProfile } from "@/lib/db";
import { MAX_NAME_LENGTH, MAX_PHONE_LENGTH } from "@/lib/validate";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { resident } = result;
    return NextResponse.json({
      name: resident.name,
      phoneNumber: resident.phone_number,
    });
  } catch (error) {
    console.error("GET /api/resident/profile error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    const ip = getClientIp(request);
    const { limited } = rateLimit(`resident:profile:${ip}`, 20, 60_000);
    if (limited) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const { name, phoneNumber } = body as { name?: string; phoneNumber?: string };
    if (name !== undefined && typeof name !== "string") {
      return NextResponse.json({ error: "Invalid name" }, { status: 400 });
    }
    if (phoneNumber !== undefined && typeof phoneNumber !== "string") {
      return NextResponse.json({ error: "Invalid phoneNumber" }, { status: 400 });
    }
    const updates: { name?: string; phone_number?: string } = {};
    if (name !== undefined) {
      const trimmed = name.trim();
      if (trimmed.length > MAX_NAME_LENGTH) {
        return NextResponse.json({ error: `Name must be ${MAX_NAME_LENGTH} characters or fewer` }, { status: 400 });
      }
      updates.name = trimmed;
    }
    if (phoneNumber !== undefined) {
      const trimmed = phoneNumber.trim();
      if (trimmed.length > MAX_PHONE_LENGTH) {
        return NextResponse.json({ error: `Phone must be ${MAX_PHONE_LENGTH} characters or fewer` }, { status: 400 });
      }
      updates.phone_number = trimmed;
    }
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Provide name or phoneNumber to update" }, { status: 400 });
    }
    await updateResidentProfile(session.user.id, updates);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PUT /api/resident/profile error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
