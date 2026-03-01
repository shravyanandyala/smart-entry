/** GET: Door health status from DB. POST: Check Shelly device directly, update DB, return status. Admin only. */
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getDoorHealth, recordShellyError, recordShellySuccess } from "@/lib/db";
import { checkDoorDevice } from "@/lib/shelly";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const status = await getDoorHealth();
    return NextResponse.json(status, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("GET /api/admin/door-health error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST() {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;

  try {
    const result = await checkDoorDevice();
    if (result.success) {
      await recordShellySuccess();
    } else {
      await recordShellyError(result.error ?? "Check failed");
    }
    const status = await getDoorHealth();
    return NextResponse.json(status, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("POST /api/admin/door-health error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
