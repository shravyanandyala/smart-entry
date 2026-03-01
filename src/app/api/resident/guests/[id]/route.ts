/** DELETE: Revoke a guest pin created by this resident. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import { getGuestById, deleteGuestAccess } from "@/lib/db";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    const { id } = await params;
    const guest = await getGuestById(id);
    if (!guest) {
      return NextResponse.json({ error: "Guest not found" }, { status: 404 });
    }
    if (guest.created_by_resident_id !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await deleteGuestAccess(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/resident/guests/[id] error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
