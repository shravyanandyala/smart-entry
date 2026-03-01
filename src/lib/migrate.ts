/**
 * Schema migrations for Vercel Postgres: creates/alters tables and indexes.
 * Safe to run multiple times (IF NOT EXISTS, ADD COLUMN IF NOT EXISTS).
 */
import { sql } from "@vercel/postgres";

/** Create or update all app tables and indexes. */
export async function migrate() {
  await sql`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`;

  await sql`
    CREATE TABLE IF NOT EXISTS apartments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      unit_number TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS residents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      apartment_id UUID NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS visits (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      apartment_id UUID NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
      visitor_name TEXT NOT NULL DEFAULT '',
      visitor_message TEXT NOT NULL DEFAULT '',
      photo_blob_url TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'unlocked', 'denied', 'expired')),
      responded_by TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS admin_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL
    )
  `;

  await sql`ALTER TABLE residents ADD COLUMN IF NOT EXISTS pin_hash TEXT`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_residents_pin_hash ON residents(pin_hash) WHERE pin_hash IS NOT NULL`;

  await sql`CREATE INDEX IF NOT EXISTS idx_residents_apartment ON residents(apartment_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_visits_apartment ON visits(apartment_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_visits_status ON visits(status)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_visits_created ON visits(created_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_residents_phone ON residents(phone_number)`;

  await sql`
    CREATE TABLE IF NOT EXISTS guest_access (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      pin_hash TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE guest_access ADD COLUMN IF NOT EXISTS created_by_resident_id UUID REFERENCES residents(id) ON DELETE SET NULL`;
  await sql`ALTER TABLE guest_access ADD COLUMN IF NOT EXISTS apartment_id UUID REFERENCES apartments(id) ON DELETE SET NULL`;
  await sql`CREATE INDEX IF NOT EXISTS idx_guest_access_created_by ON guest_access(created_by_resident_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS owners (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE owners ADD COLUMN IF NOT EXISTS phone_number TEXT NOT NULL`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_owners_pin_hash ON owners(pin_hash)`;
  await sql`
    CREATE TABLE IF NOT EXISTS owner_apartments (
      owner_id UUID NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
      apartment_id UUID NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
      PRIMARY KEY (owner_id, apartment_id)
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_owner_apartments_owner ON owner_apartments(owner_id)`;
  await sql`
    CREATE TABLE IF NOT EXISTS owner_push_subscriptions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id UUID NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_owner_push_subscriptions_owner ON owner_push_subscriptions(owner_id)`;
  await sql`ALTER TABLE guest_access ADD COLUMN IF NOT EXISTS created_by_owner_id UUID REFERENCES owners(id) ON DELETE SET NULL`;

  await sql`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      resident_id UUID NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_push_subscriptions_resident ON push_subscriptions(resident_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS door_state (
      id INT PRIMARY KEY DEFAULT 1,
      last_unlocked_at TIMESTAMPTZ NOT NULL DEFAULT '1970-01-01 00:00:00+00',
      CONSTRAINT door_state_single_row CHECK (id = 1)
    )
  `;
  await sql`INSERT INTO door_state (id, last_unlocked_at) VALUES (1, '1970-01-01 00:00:00+00') ON CONFLICT (id) DO NOTHING`;
  await sql`ALTER TABLE door_state ADD COLUMN IF NOT EXISTS last_shelly_error TEXT`;
  await sql`ALTER TABLE door_state ADD COLUMN IF NOT EXISTS last_shelly_error_at TIMESTAMPTZ`;
  await sql`ALTER TABLE door_state ADD COLUMN IF NOT EXISTS last_shelly_ok_at TIMESTAMPTZ`;

  await sql`
    CREATE TABLE IF NOT EXISTS entry_log (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_name TEXT NOT NULL,
      actor_type TEXT NOT NULL CHECK (actor_type IN ('resident', 'guest', 'owner')),
      apartment_id UUID REFERENCES apartments(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE entry_log DROP CONSTRAINT IF EXISTS entry_log_actor_type_check`;
  await sql`ALTER TABLE entry_log ADD CONSTRAINT entry_log_actor_type_check CHECK (actor_type IN ('resident', 'guest', 'owner'))`;
  await sql`CREATE INDEX IF NOT EXISTS idx_entry_log_apartment ON entry_log(apartment_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_entry_log_created ON entry_log(created_at DESC)`;
  await sql`ALTER TABLE entry_log ADD COLUMN IF NOT EXISTS guest_access_id UUID REFERENCES guest_access(id) ON DELETE SET NULL`;
  await sql`CREATE INDEX IF NOT EXISTS idx_entry_log_guest_access ON entry_log(guest_access_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS login_log (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL DEFAULT '',
      user_role TEXT NOT NULL,
      ip_address TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_login_log_created ON login_log(created_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_login_log_user ON login_log(user_id)`;
}

/** Truncate all app tables; schema is unchanged. Run migrate() first if tables might be missing. */
export async function resetDb() {
  await sql`TRUNCATE TABLE owner_push_subscriptions, owner_apartments, push_subscriptions, visits, residents, guest_access, owners, apartments, admin_users, entry_log, login_log RESTART IDENTITY CASCADE`;
  await sql`UPDATE door_state SET last_unlocked_at = '1970-01-01 00:00:00+00', last_shelly_error = NULL, last_shelly_error_at = NULL, last_shelly_ok_at = NULL WHERE id = 1`;
}

/** Drop all app tables (schema removed). Run migrate() after to recreate. */
export async function dropAllTables() {
  await sql`DROP TABLE IF EXISTS owner_push_subscriptions CASCADE`;
  await sql`DROP TABLE IF EXISTS owner_apartments CASCADE`;
  await sql`DROP TABLE IF EXISTS push_subscriptions CASCADE`;
  await sql`DROP TABLE IF EXISTS visits CASCADE`;
  await sql`DROP TABLE IF EXISTS residents CASCADE`;
  await sql`DROP TABLE IF EXISTS guest_access CASCADE`;
  await sql`DROP TABLE IF EXISTS owners CASCADE`;
  await sql`DROP TABLE IF EXISTS admin_users CASCADE`;
  await sql`DROP TABLE IF EXISTS apartments CASCADE`;
  await sql`DROP TABLE IF EXISTS entry_log CASCADE`;
  await sql`DROP TABLE IF EXISTS door_state CASCADE`;
  await sql`DROP TABLE IF EXISTS login_log CASCADE`;
}
