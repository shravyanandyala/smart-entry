/**
 * Web Push (VAPID): send visitor-at-door notifications to resident devices.
 * Requires VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (e.g. from `npm run push-keys`).
 */
import webpush from "web-push";
import type { PushSubscriptionRow } from "./types";

const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY?.trim();
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY?.trim();

/** VAPID subject must be a valid mailto: or https: URL; Apple rejects invalid subjects (e.g. .local). Set in env (e.g. your app URL). */
const VAPID_SUBJECT = process.env.VAPID_SUBJECT?.trim() || "mailto:support@example.com";

/** True if VAPID keys are set so push can be used. */
export function isPushConfigured(): boolean {
  return !!(VAPID_PUBLIC && VAPID_PRIVATE);
}

export function getVapidPublicKey(): string | null {
  return VAPID_PUBLIC ?? null;
}

function getWebPush(): typeof webpush {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
    throw new Error("VAPID keys not configured");
  }
  webpush.setVapidDetails(
    VAPID_SUBJECT,
    VAPID_PUBLIC,
    VAPID_PRIVATE
  );
  return webpush;
}

export interface VisitPushPayload {
  type: "visit";
  visitId: string;
  visitorName: string;
  visitorMessage: string;
  title: string;
  body: string;
}

export interface GuestUnlockPushPayload {
  type: "guest_unlock";
  guestName: string;
  title: string;
  body: string;
}

export interface ShellyErrorPushPayload {
  type: "shelly_error";
  title: string;
  body: string;
  errorMessage: string;
  url?: string;
}

/** Subscription shape used for sending (resident or owner). */
type PushSubscriptionLike = { endpoint: string; p256dh: string; auth: string; id?: string };

function sendPush(
  subscription: PushSubscriptionLike,
  payload: VisitPushPayload | GuestUnlockPushPayload | ShellyErrorPushPayload
): Promise<{ success: boolean; error?: string }> {
  const wp = getWebPush();
  const pushSubscription = {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: subscription.p256dh,
      auth: subscription.auth,
    },
  };
  return wp.sendNotification(pushSubscription, JSON.stringify(payload), {
    TTL: 60,
    urgency: "high",
    contentEncoding: "aes128gcm",
  }).then(() => ({ success: true })).catch((error) => {
    const err = error as { statusCode?: number; body?: string };
    const message = error instanceof Error ? error.message : "Unknown error";
    const detail = err.statusCode != null ? ` statusCode=${err.statusCode}` : "";
    console.error(
      "[push] send failed: subId=",
      subscription.id ?? "?",
      "statusCode=",
      err.statusCode,
      "body=",
      typeof err.body === "string" ? err.body : JSON.stringify(err.body),
      "message=",
      message
    );
    if (err.statusCode === 403 && String(err.body ?? "").includes("BadJwtToken")) {
      console.error(
        "[push] 403 BadJwtToken: VAPID keys don't match subscription. Use the same VAPID pair in Vercel as when the user enabled push, or have resident Disable then re-enable push."
      );
    }
    return { success: false, error: message + detail };
  });
}

/** Send a "someone at the door" push to one subscription (one resident device). */
export async function sendVisitNotification(
  subscription: PushSubscriptionRow,
  payload: VisitPushPayload
): Promise<{ success: boolean; error?: string }> {
  return sendPush(subscription, payload);
}

/** Notify resident or owner when a guest they created opens the door. */
export async function sendGuestUnlockNotification(
  subscription: PushSubscriptionLike,
  payload: GuestUnlockPushPayload
): Promise<{ success: boolean; error?: string }> {
  return sendPush(subscription, payload);
}

/** Notify owners (and any admin with push) when the Shelly device returns an error. */
export async function sendShellyErrorNotification(
  subscription: PushSubscriptionLike,
  payload: ShellyErrorPushPayload
): Promise<{ success: boolean; error?: string }> {
  return sendPush(subscription, payload);
}
