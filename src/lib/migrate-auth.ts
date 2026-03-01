import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";

/** Validate Bearer token against MIGRATION_SECRET in constant time. Returns NextResponse error or null if valid. */
export function requireMigrationSecret(request: Request): NextResponse | null {
  const authHeader = request.headers.get("authorization");
  const migrationSecret = process.env.MIGRATION_SECRET;

  if (!migrationSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const expected = `Bearer ${migrationSecret}`;
  if (!authHeader || authHeader.length !== expected.length) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const a = Buffer.from(authHeader, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (!timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
