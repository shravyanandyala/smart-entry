/** GET: Owner profile (name, phone). PUT: Update name and/or phone. Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import { updateOwnerName, updateOwnerPhone } from "@/lib/db";
import { MAX_NAME_LENGTH, MAX_PHONE_LENGTH } from "@/lib/validate";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET() {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { owner } = result;
    return NextResponse.json({
      name: owner.name,
      phoneNumber: owner.phone_number ?? "",
    });
  } catch (error) {
    console.error("GET /api/owner/profile error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const ip = getClientIp(request);
    const { limited } = rateLimit(`owner:profile:${ip}`, 20, 60_000);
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
    if (name !== undefined && name.trim().length > MAX_NAME_LENGTH) {
      return NextResponse.json({ error: `Name must be ${MAX_NAME_LENGTH} characters or fewer` }, { status: 400 });
    }
    if (phoneNumber !== undefined && phoneNumber.trim().length > MAX_PHONE_LENGTH) {
      return NextResponse.json({ error: `Phone must be ${MAX_PHONE_LENGTH} characters or fewer` }, { status: 400 });
    }
    if (name === undefined && phoneNumber === undefined) {
      return NextResponse.json(
        { error: "Provide name or phoneNumber to update" },
        { status: 400 }
      );
    }
    if (name !== undefined && name.trim()) {
      await updateOwnerName(session.user.id, name.trim());
    }
    if (phoneNumber !== undefined) {
      await updateOwnerPhone(session.user.id, phoneNumber.trim());
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PUT /api/owner/profile error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
