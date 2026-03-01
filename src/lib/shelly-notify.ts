/**
 * When the Shelly device fails: record error in DB and push-notify all owners.
 */
import { recordShellyError, getAllOwnerPushSubscriptions } from "@/lib/db";
import { sendShellyErrorNotification, isPushConfigured } from "@/lib/push";

export async function notifyShellyError(errorMessage: string): Promise<void> {
  await recordShellyError(errorMessage);
  if (!isPushConfigured()) return;
  const subs = await getAllOwnerPushSubscriptions();
  const title = "Door device error";
  const body = errorMessage.length > 100 ? `${errorMessage.slice(0, 97)}...` : errorMessage;
  for (const sub of subs) {
    try {
      await sendShellyErrorNotification(sub, {
        type: "shelly_error",
        title,
        body,
        errorMessage,
        url: "/owner",
      });
    } catch (err) {
      console.error("[shelly-notify] push failed for owner sub:", err);
    }
  }
}
