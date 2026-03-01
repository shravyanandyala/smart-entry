/** POST: Add resident to one of owner's units. DELETE: Remove resident (only from owner's units). Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import {
  createResident,
  deleteResident,
  getOwnerApartmentIds,
  getResidentById,
  setResidentPin,
} from "@/lib/db";
import { hashPin, generatePin } from "@/lib/pin";
import { MAX_NAME_LENGTH, MAX_PHONE_LENGTH } from "@/lib/validate";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const ip = getClientIp(request);
    const { limited } = rateLimit(`owner:residents:${ip}`, 30, 60_000);
    if (limited) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const ownerAptIds = await getOwnerApartmentIds(session.user.id);
    if (ownerAptIds.length === 0) {
      return NextResponse.json(
        { error: "You have no units assigned. Contact the admin." },
        { status: 403 }
      );
    }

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
    if (!ownerAptIds.includes(apartmentId)) {
      return NextResponse.json({ error: "Not your unit" }, { status: 403 });
    }

    const resident = await createResident(apartmentId, name, phone);
    const pin = generatePin(6);
    const pinHash = await hashPin(pin);
    await setResidentPin(resident.id, pinHash);

    return NextResponse.json(
      {
        id: resident.id,
        apartment_id: resident.apartment_id,
        name: resident.name,
        phone_number: resident.phone_number,
        created_at: resident.created_at,
        pin,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/owner/residents error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const ownerAptIds = await getOwnerApartmentIds(session.user.id);
    const body = await request.json();
    const { id }: { id: string } = body;
    if (!id) {
      return NextResponse.json(
        { error: "Missing required field: id" },
        { status: 400 }
      );
    }

    const resident = await getResidentById(id);
    if (!resident) {
      return NextResponse.json({ error: "Resident not found" }, { status: 404 });
    }
    if (!ownerAptIds.includes(resident.apartment_id)) {
      return NextResponse.json({ error: "Not your unit" }, { status: 403 });
    }

    await deleteResident(id);
    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/owner/residents error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
