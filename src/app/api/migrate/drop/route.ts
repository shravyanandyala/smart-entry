/** POST: Drop all app tables. Requires Bearer MIGRATION_SECRET. Run POST /api/migrate after to recreate schema. */
import { NextResponse } from "next/server";
import { dropAllTables } from "@/lib/migrate";
import { requireMigrationSecret } from "@/lib/migrate-auth";

export async function POST(request: Request) {
  const authError = requireMigrationSecret(request);
  if (authError) return authError;

  try {
    await dropAllTables();
    return NextResponse.json({
      success: true,
      message: "All tables dropped. Call POST /api/migrate to recreate schema and optionally create admin.",
    });
  } catch (error) {
    console.error("Drop failed:", error);
    return NextResponse.json(
      { error: "Drop failed", details: String(error) },
      { status: 500 }
    );
  }
}
