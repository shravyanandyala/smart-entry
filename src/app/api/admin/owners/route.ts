/** GET: List all owners. POST: Create owner (name; PIN auto-generated and returned). Admin only. */
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  createOwner,
  getAllOwners,
  getOwnerApartmentIds,
  getAllGuestPinHashes,
  getAllResidentPinHashes,
  getAllOwnerPinHashes,
} from "@/lib/db";
import { hashPin, generatePin, verifyPin } from "@/lib/pin";
import { MAX_NAME_LENGTH, MAX_PHONE_LENGTH } from "@/lib/validate";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

const MAX_PIN_RETRIES = 10;

export async function GET() {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const owners = await getAllOwners();
    const withApts = await Promise.all(
      owners.map(async (o) => ({
        ...o,
        phone_number: (o as { phone_number?: string }).phone_number ?? "",
        apartment_ids: await getOwnerApartmentIds(o.id),
      }))
    );
    return NextResponse.json(withApts);
  } catch (error) {
    console.error("GET /api/admin/owners error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  const ip = getClientIp(request);
  const { limited } = rateLimit(`admin:owners:${ip}`, 20, 60_000);
  if (limited) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const { name, phoneNumber }: { name?: string; phoneNumber?: string } = body;
    const ownerName = name != null ? String(name).trim() : "";
    const phone = phoneNumber != null ? String(phoneNumber).trim() : "";
    if (!ownerName) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      );
    }
    if (ownerName.length > MAX_NAME_LENGTH) {
      return NextResponse.json(
        { error: `Name must be ${MAX_NAME_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }
    if (!phone) {
      return NextResponse.json(
        { error: "Phone number is required" },
        { status: 400 }
      );
    }
    if (phone.length > MAX_PHONE_LENGTH) {
      return NextResponse.json(
        { error: `Phone number must be ${MAX_PHONE_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }

    const [guestHashes, residentHashes, ownerHashes] = await Promise.all([
      getAllGuestPinHashes(),
      getAllResidentPinHashes(),
      getAllOwnerPinHashes(),
    ]);
    const allHashes = [...guestHashes, ...residentHashes, ...ownerHashes];
    let pin: string | null = null;
    let pinHash: string | null = null;
    for (let i = 0; i < MAX_PIN_RETRIES; i++) {
      const candidate = generatePin(6);
      let isDuplicate = false;
      for (const h of allHashes) {
        if (await verifyPin(candidate, h)) {
          isDuplicate = true;
          break;
        }
      }
      if (!isDuplicate) {
        pin = candidate;
        pinHash = await hashPin(candidate);
        break;
      }
    }
    if (!pin || !pinHash) {
      return NextResponse.json(
        { error: "Could not generate unique PIN; try again" },
        { status: 500 }
      );
    }

    const owner = await createOwner(ownerName, pinHash, phone);
    return NextResponse.json(
      {
        id: owner.id,
        name: owner.name,
        phone_number: owner.phone_number,
        created_at: owner.created_at,
        pin,
        apartment_ids: [],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/owners error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
