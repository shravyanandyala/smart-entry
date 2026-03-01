/** POST: Run migrations and optionally create admin from ADMIN_EMAIL/ADMIN_PASSWORD. Requires Bearer MIGRATION_SECRET. */
import { NextResponse } from "next/server";
import { migrate } from "@/lib/migrate";
import { sql } from "@vercel/postgres";
import { hash } from "bcryptjs";
import { requireMigrationSecret } from "@/lib/migrate-auth";

export async function POST(request: Request) {
  const authError = requireMigrationSecret(request);
  if (authError) return authError;

  try {
    await migrate();

    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (adminEmail && adminPassword) {
      const passwordHash = await hash(adminPassword, 12);
      await sql`
        INSERT INTO admin_users (email, password_hash)
        VALUES (${adminEmail}, ${passwordHash})
        ON CONFLICT (email) DO NOTHING
      `;
    }

    return NextResponse.json({ success: true, message: "Migration complete" });
  } catch (error) {
    console.error("Migration failed:", error);
    return NextResponse.json(
      { error: "Migration failed", details: String(error) },
      { status: 500 }
    );
  }
}
