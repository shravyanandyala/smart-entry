/** POST: Regenerate resident PIN. Body: { residentId }. Owner only; resident must be in one of owner's units. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import { getOwnerApartmentIds, getResidentById, setResidentPin } from "@/lib/db";
import { hashPin, generatePin } from "@/lib/pin";

export async function POST(request: Request) {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const ownerAptIds = await getOwnerApartmentIds(session.user.id);
    const body = await request.json();
    const { residentId }: { residentId: string } = body;
    if (!residentId) {
      return NextResponse.json(
        { error: "residentId is required" },
        { status: 400 }
      );
    }

    const resident = await getResidentById(residentId);
    if (!resident) {
      return NextResponse.json({ error: "Resident not found" }, { status: 404 });
    }
    if (!ownerAptIds.includes(resident.apartment_id)) {
      return NextResponse.json({ error: "Not your unit" }, { status: 403 });
    }

    const pin = generatePin(6);
    const pinHash = await hashPin(pin);
    await setResidentPin(residentId, pinHash);
    return NextResponse.json({ pin });
  } catch (error) {
    console.error("POST /api/owner/residents/pin error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
