/** POST: Run migrate() then truncate all tables. Requires Bearer MIGRATION_SECRET. */
import { NextResponse } from "next/server";
import { migrate, resetDb } from "@/lib/migrate";
import { requireMigrationSecret } from "@/lib/migrate-auth";

export async function POST(request: Request) {
  const authError = requireMigrationSecret(request);
  if (authError) return authError;

  try {
    await migrate();
    await resetDb();
    return NextResponse.json({
      success: true,
      message: "Database reset. Schema ensured, all data cleared. Call POST /api/migrate to recreate admin user if needed.",
    });
  } catch (error) {
    console.error("Reset failed:", error);
    return NextResponse.json(
      { error: "Reset failed", details: String(error) },
      { status: 500 }
    );
  }
}
