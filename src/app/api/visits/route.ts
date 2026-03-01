/** POST: Create visit (visitor flow). Uploads photo to Blob, creates visit, sends push to residents. Returns visit, notified, contactHints. */
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import {
  createVisit,
  getApartmentById,
  getPushSubscriptionsForApartment,
} from "@/lib/db";
import { sendVisitNotification } from "@/lib/push";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { createVisitStatusToken } from "@/lib/visit-status-token";

const MAX_VISITOR_NAME_LENGTH = 200;
const MAX_VISITOR_MESSAGE_LENGTH = 500;
const MAX_PHOTO_BASE64_LENGTH = 10 * 1024 * 1024; // ~10MB base64

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "XXX-XXX-XXXX";
  const last4 = digits.slice(-4);
  return `XXX-XXX-${last4}`;
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const { limited, retryAfterMs } = rateLimit(`visit:${ip}`, 10, 60_000);
    if (limited) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
      );
    }

    const body = await request.json();
    const {
      apartmentId,
      visitorName,
      visitorMessage,
      photoBase64,
    }: {
      apartmentId: string;
      visitorName: string;
      visitorMessage: string;
      photoBase64: string;
    } = body;

    if (!apartmentId || !visitorName) {
      return NextResponse.json(
        { error: "Missing required fields: apartmentId, visitorName" },
        { status: 400 }
      );
    }

    if (visitorName.length > MAX_VISITOR_NAME_LENGTH) {
      return NextResponse.json(
        { error: `Visitor name must be ${MAX_VISITOR_NAME_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }
    if (visitorMessage && visitorMessage.length > MAX_VISITOR_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `Message must be ${MAX_VISITOR_MESSAGE_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }
    if (photoBase64 && photoBase64.length > MAX_PHOTO_BASE64_LENGTH) {
      return NextResponse.json(
        { error: "Photo is too large" },
        { status: 400 }
      );
    }

    const apartment = await getApartmentById(apartmentId);
    if (!apartment) {
      return NextResponse.json(
        { error: "Invalid apartment" },
        { status: 400 }
      );
    }

    let blobUrl = "";

    if (photoBase64) {
      try {
        const buffer = Buffer.from(
          photoBase64.replace(/^data:image\/\w+;base64,/, ""),
          "base64"
        );
        const blob = await put(
          `visits/${Date.now()}.jpg`,
          buffer,
          { access: "private", contentType: "image/jpeg" }
        );
        blobUrl = blob.pathname;
      } catch (blobErr) {
        console.error("Blob upload failed:", blobErr);
        return NextResponse.json(
          { error: "Failed to upload photo. Please try again." },
          { status: 500 }
        );
      }
    }

    const visit = await createVisit(
      apartmentId,
      visitorName,
      visitorMessage || "",
      blobUrl
    );

    let notified = false;
    const maskedPhones: string[] = [];

    if (apartment?.residents) {
      const pushSubs = await getPushSubscriptionsForApartment(apartmentId);
      console.log(
        "[visits] push: apartmentId=",
        apartmentId,
        "residents=",
        apartment.residents.length,
        "pushSubscriptions=",
        pushSubs.length
      );
      if (pushSubs.length === 0) {
        console.log("[visits] push: no subscriptions for this apartment; visitor will see contact hints if residents have phone numbers");
      }
      for (const resident of apartment.residents) {
        let residentNotified = false;
        const residentPushSubs = pushSubs.filter((s) => s.resident_id === resident.id);
        console.log("[visits] push: resident", resident.id, resident.name, "subscriptions=", residentPushSubs.length);
        for (const sub of residentPushSubs) {
          const result = await sendVisitNotification(sub, {
            type: "visit",
            visitId: visit.id,
            visitorName,
            visitorMessage: visitorMessage || "",
            title: `${visitorName} is at the door`,
            body: (visitorMessage || "").trim(),
          });
          if (result.success) {
            residentNotified = true;
            console.log("[visits] push: sent successfully to subscription", sub.id);
          } else {
            console.error("[visits] push: failed for subscription", sub.id, "error:", result.error, "endpoint:", sub.endpoint?.slice(0, 60) + "...");
          }
        }
        if (residentNotified) {
          notified = true;
        } else if (resident.phone_number?.trim()) {
          maskedPhones.push(maskPhone(resident.phone_number));
        }
      }
      console.log("[visits] push: notified=", notified, "contactHints count=", maskedPhones.length);
    }

    const statusToken = createVisitStatusToken(visit.id);

    return NextResponse.json(
      {
        visit,
        statusToken,
        notified,
        contactHints: maskedPhones,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/visits error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
