/** GET: List guest access. POST: Create guest (name, expiresAt); PIN is auto-generated and returned. DELETE: Remove guest. Admin only. */
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  getGuestAccessListWithCreator,
  deleteGuestAccess,
} from "@/lib/db";
import { createGuestWithUniquePin } from "@/lib/guest-create";
import { isValidUuid } from "@/lib/validate";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET() {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  const guests = await getGuestAccessListWithCreator();
  return NextResponse.json(guests);
}

export async function POST(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  const ip = getClientIp(request);
  const { limited } = rateLimit(`admin:guests:${ip}`, 20, 60_000);
  if (limited) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const name = body.name != null ? String(body.name) : "";
  const expiresAt = body.expiresAt != null ? String(body.expiresAt) : "";
  if (!expiresAt) {
    return NextResponse.json(
      { error: "Name and expiration date are required" },
      { status: 400 }
    );
  }

  const result = await createGuestWithUniquePin(name, expiresAt, {});
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const { guest, pin } = result;
  return NextResponse.json({
    id: guest.id,
    name: guest.name,
    expires_at: guest.expires_at,
    created_at: guest.created_at,
    pin,
  });
}

export async function DELETE(request: Request) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  const ip = getClientIp(request);
  const { limited } = rateLimit(`admin:guests:delete:${ip}`, 30, 60_000);
  if (limited) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const id = body.id != null ? String(body.id) : "";
  if (!id) {
    return NextResponse.json({ error: "ID is required" }, { status: 400 });
  }
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid ID format" }, { status: 400 });
  }

  await deleteGuestAccess(id);
  return NextResponse.json({ ok: true });
}
