import { handlers } from "@/lib/auth";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";

export const GET = handlers.GET;

export async function POST(request: NextRequest) {
  if (request.url.includes("/callback/credentials")) {
    const ip = getClientIp(request);
    const { limited } = rateLimit(`auth:${ip}`, 5, 60_000);
    if (limited) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429 }
      );
    }
  }
  return handlers.POST(request);
}
