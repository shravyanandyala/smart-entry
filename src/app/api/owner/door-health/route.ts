/** GET: Door health status from DB. POST: Check Shelly device directly, update DB, return status. Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import { getDoorHealth, recordShellyError, recordShellySuccess } from "@/lib/db";
import { checkDoorDevice } from "@/lib/shelly";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await requireOwner();
  if ("error" in result) return result.error;

  try {
    const status = await getDoorHealth();
    return NextResponse.json(status, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("GET /api/owner/door-health error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST() {
  const result = await requireOwner();
  if ("error" in result) return result.error;

  try {
    const checkResult = await checkDoorDevice();
    if (checkResult.success) {
      await recordShellySuccess();
    } else {
      await recordShellyError(checkResult.error ?? "Check failed");
    }
    const status = await getDoorHealth();
    return NextResponse.json(status, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("POST /api/owner/door-health error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
