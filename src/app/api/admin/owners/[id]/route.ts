/** GET: Owner with apartment_ids. PUT: Update name and/or apartmentIds. DELETE: Remove owner. Admin only. */
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  getOwnerById,
  getOwnerApartmentIds,
  setOwnerApartmentIds,
  updateOwnerName,
  updateOwnerPhone,
  deleteOwner,
} from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const { id } = await params;
    const owner = await getOwnerById(id);
    if (!owner) {
      return NextResponse.json({ error: "Owner not found" }, { status: 404 });
    }
    const apartment_ids = await getOwnerApartmentIds(id);
    return NextResponse.json({ ...owner, apartment_ids });
  } catch (error) {
    console.error("GET /api/admin/owners/[id] error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const { id } = await params;
    const owner = await getOwnerById(id);
    if (!owner) {
      return NextResponse.json({ error: "Owner not found" }, { status: 404 });
    }

    const body = await request.json();
    const {
      name,
      phoneNumber,
      apartmentIds,
    }: { name?: string; phoneNumber?: string; apartmentIds?: string[] } = body;

    if (apartmentIds !== undefined) {
      await setOwnerApartmentIds(id, Array.isArray(apartmentIds) ? apartmentIds : []);
    }
    if (name !== undefined && String(name).trim()) {
      await updateOwnerName(id, String(name).trim());
    }
    if (phoneNumber !== undefined) {
      await updateOwnerPhone(id, String(phoneNumber).trim());
    }
    const updated = await getOwnerById(id);
    const apartment_ids = await getOwnerApartmentIds(id);
    return NextResponse.json({ ...updated, apartment_ids });
  } catch (error) {
    console.error("PUT /api/admin/owners/[id] error:", error);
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
    const owner = await getOwnerById(id);
    if (!owner) {
      return NextResponse.json({ error: "Owner not found" }, { status: 404 });
    }
    await deleteOwner(id);
    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/admin/owners/[id] error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
