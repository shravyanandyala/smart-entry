/** GET: List guest pins created by this resident. POST: Create a guest pin (name, expiresAt); PIN returned once. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import { getGuestsByResidentId } from "@/lib/db";
import { createGuestWithUniquePin } from "@/lib/guest-create";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    const guests = await getGuestsByResidentId(session.user.id);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- omit pin_hash from response
    const safe = guests.map(({ pin_hash: _p, ...g }) => g);
    return NextResponse.json(safe);
  } catch (error) {
    console.error("GET /api/resident/guests error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    const ip = getClientIp(request);
    const { limited } = rateLimit(`resident:guests:${ip}`, 20, 60_000);
    if (limited) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json().catch(() => ({}));
    const name = body.name != null ? String(body.name) : "";
    const expiresAt = body.expiresAt != null ? String(body.expiresAt) : "";
    if (!expiresAt) {
      return NextResponse.json(
        { error: "Name and expiration date are required" },
        { status: 400 }
      );
    }

    const createResult = await createGuestWithUniquePin(name, expiresAt, {
      createdByResidentId: session.user.id,
      apartmentId: session.user.apartmentId,
    });
    if ("error" in createResult) {
      return NextResponse.json(
        { error: createResult.error },
        { status: createResult.status }
      );
    }

    const { guest, pin } = createResult;
    return NextResponse.json({
      id: guest.id,
      name: guest.name,
      expires_at: guest.expires_at,
      created_at: guest.created_at,
      pin,
    });
  } catch (error) {
    console.error("POST /api/resident/guests error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
