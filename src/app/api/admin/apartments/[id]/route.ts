/** PUT: Update apartment. DELETE: Delete apartment (cascades residents/visits). Admin only. */
import { NextResponse } from "next/server";
import {
  updateApartment,
  deleteApartment,
} from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const { id } = await params;
    const body = await request.json();
    const { unitNumber } = body as { unitNumber?: string };

    if (!unitNumber?.trim()) {
      return NextResponse.json(
        { error: "Missing required field: unitNumber" },
        { status: 400 }
      );
    }

    const displayName = `Apt ${unitNumber.trim()}`;
    const apartment = await updateApartment(id, unitNumber.trim(), displayName);
    return NextResponse.json(apartment);
  } catch (error) {
    console.error("PUT /api/admin/apartments/[id] error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const { id } = await params;
    await deleteApartment(id);
    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/admin/apartments/[id] error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
