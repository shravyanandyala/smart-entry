/** GET: List apartments with residents. POST: Create apartment. Admin only. */
import { NextResponse } from "next/server";
import { getApartmentsWithResidents, createApartment } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const apartments = await getApartmentsWithResidents();
    return NextResponse.json(apartments);
  } catch (error) {
    console.error("GET /api/admin/apartments error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { unitNumber } = body as { unitNumber?: string };

    if (!unitNumber?.trim()) {
      return NextResponse.json(
        { error: "Missing required field: unitNumber" },
        { status: 400 }
      );
    }

    const displayName = `Apt ${unitNumber.trim()}`;
    const apartment = await createApartment(unitNumber.trim(), displayName);
    return NextResponse.json(apartment, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/apartments error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
