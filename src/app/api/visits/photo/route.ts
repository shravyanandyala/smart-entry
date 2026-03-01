/** GET: Stream a private blob image for a visit. Query: visitId=xxx. Requires auth: resident (same unit), owner (unit assigned), or admin. */
import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { auth } from "@/lib/auth";
import { getVisitById, getOwnerApartmentIds } from "@/lib/db";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = session.user.role as string;
  if (role !== "resident" && role !== "owner" && role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const visitId = searchParams.get("visitId");
  if (!visitId || visitId.includes("..")) {
    return NextResponse.json({ error: "Invalid visitId" }, { status: 400 });
  }

  const visit = await getVisitById(visitId.trim());
  if (!visit) {
    return NextResponse.json({ error: "Visit not found" }, { status: 404 });
  }

  if (role === "resident") {
    const apartmentId = (session.user as { apartmentId?: string }).apartmentId;
    if (!apartmentId || visit.apartment_id !== apartmentId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (role === "owner") {
    const ownerAptIds = await getOwnerApartmentIds(session.user.id);
    if (!ownerAptIds.includes(visit.apartment_id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }
  // admin: allow any visit

  const pathname = visit.photo_blob_url?.trim().replace(/^\/+/, "") ?? "";
  if (!pathname || !pathname.includes("visits/")) {
    return NextResponse.json({ error: "No photo for this visit" }, { status: 404 });
  }

  try {
    const result = await get(pathname, { access: "private" });
    if (!result) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType ?? "image/jpeg",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    console.error("Blob get failed:", err);
    return NextResponse.json({ error: "Failed to load image" }, { status: 500 });
  }
}
