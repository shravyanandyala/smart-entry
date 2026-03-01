/** POST: Create resident (firstName, lastName, phoneNumber required). PIN is auto-generated and returned once. DELETE: Remove resident. Admin only. */
import { NextResponse } from "next/server";
import { createResident, deleteResident, setResidentPin } from "@/lib/db";
import { hashPin, generatePin } from "@/lib/pin";
import { requireAdmin } from "@/lib/admin-auth";
import { MAX_NAME_LENGTH, MAX_PHONE_LENGTH } from "@/lib/validate";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  const ip = getClientIp(request);
  const { limited } = rateLimit(`admin:residents:${ip}`, 30, 60_000);
  if (limited) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const {
      apartmentId,
      firstName,
      lastName,
      phoneNumber,
    }: { apartmentId: string; firstName: string; lastName: string; phoneNumber: string } = body;

    const first = firstName != null ? String(firstName).trim() : "";
    const last = lastName != null ? String(lastName).trim() : "";
    const phone = phoneNumber != null ? String(phoneNumber).trim() : "";
    const name = `${first} ${last}`.trim();
    if (!apartmentId || !name || !phone) {
      return NextResponse.json(
        { error: "Missing required fields: apartmentId, firstName, lastName, phoneNumber" },
        { status: 400 }
      );
    }
    if (name.length > MAX_NAME_LENGTH) {
      return NextResponse.json(
        { error: `Name must be ${MAX_NAME_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }
    if (phone.length > MAX_PHONE_LENGTH) {
      return NextResponse.json(
        { error: `Phone number must be ${MAX_PHONE_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }

    const resident = await createResident(apartmentId, name, phone);

    const pin = generatePin(6);
    const pinHash = await hashPin(pin);
    await setResidentPin(resident.id, pinHash);

    const response = {
      id: resident.id,
      apartment_id: resident.apartment_id,
      name: resident.name,
      phone_number: resident.phone_number,
      pin_hash: resident.pin_hash,
      created_at: resident.created_at,
      pin,
    };
    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/residents error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  const ip = getClientIp(request);
  const { limited } = rateLimit(`admin:residents:delete:${ip}`, 30, 60_000);
  if (limited) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const { id }: { id: string } = body;

    if (!id) {
      return NextResponse.json(
        { error: "Missing required field: id" },
        { status: 400 }
      );
    }

    await deleteResident(id);
    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/admin/residents error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
