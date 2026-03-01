/** GET: Public VAPID key for client push subscription. Never cached so env changes take effect. */
import { NextResponse } from "next/server";
import { getVapidPublicKey } from "@/lib/push";

const noStore = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const key = getVapidPublicKey();
  if (!key) {
    return NextResponse.json(
      { error: "Push notifications are not configured. Ask the building admin to set up VAPID keys." },
      { status: 503, headers: noStore }
    );
  }
  return NextResponse.json({ publicKey: key }, { headers: noStore });
}
