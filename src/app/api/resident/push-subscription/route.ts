/** GET: push enabled + configured. POST: save subscription (body: endpoint, keys). DELETE: remove. Resident only. */
import { NextResponse } from "next/server";
import { requireResident } from "@/lib/resident-auth";
import {
  addPushSubscription,
  deletePushSubscriptionByResident,
  getPushSubscriptionsByResidentId,
} from "@/lib/db";
import { isPushConfigured } from "@/lib/push";

export async function GET() {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    const subs = await getPushSubscriptionsByResidentId(session.user.id);
    return NextResponse.json({
      enabled: subs.length > 0,
      configured: isPushConfigured(),
    });
  } catch (error) {
    console.error("GET /api/resident/push-subscription error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    if (!isPushConfigured()) {
      return NextResponse.json(
        { error: "Push notifications are not configured" },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { endpoint, keys } = body as {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    };

    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return NextResponse.json(
        { error: "Missing endpoint or keys" },
        { status: 400 }
      );
    }

    await addPushSubscription(
      session.user.id,
      endpoint,
      keys.p256dh,
      keys.auth
    );

    return NextResponse.json({ enabled: true });
  } catch (error) {
    console.error("POST /api/resident/push-subscription error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const result = await requireResident();
    if ("error" in result) return result.error;
    const { session } = result;

    await deletePushSubscriptionByResident(session.user.id);
    return NextResponse.json({ enabled: false });
  } catch (error) {
    console.error("DELETE /api/resident/push-subscription error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
