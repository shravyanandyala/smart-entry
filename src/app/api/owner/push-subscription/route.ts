/** GET: push enabled. POST: save subscription. DELETE: remove. Owner only. */
import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner-auth";
import {
  addOwnerPushSubscription,
  deleteOwnerPushSubscriptionByOwner,
  getPushSubscriptionsByOwnerId,
} from "@/lib/db";
import { isPushConfigured } from "@/lib/push";

export async function GET() {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    const subs = await getPushSubscriptionsByOwnerId(session.user.id);
    return NextResponse.json({
      enabled: subs.length > 0,
      configured: isPushConfigured(),
    });
  } catch (error) {
    console.error("GET /api/owner/push-subscription error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const result = await requireOwner();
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

    await addOwnerPushSubscription(
      session.user.id,
      endpoint,
      keys.p256dh,
      keys.auth
    );

    return NextResponse.json({ enabled: true });
  } catch (error) {
    console.error("POST /api/owner/push-subscription error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const result = await requireOwner();
    if ("error" in result) return result.error;
    const { session } = result;

    await deleteOwnerPushSubscriptionByOwner(session.user.id);
    return NextResponse.json({ enabled: false });
  } catch (error) {
    console.error("DELETE /api/owner/push-subscription error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
