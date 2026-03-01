/**
 * Database access layer (Vercel Postgres / Neon).
 * All tables: apartments, residents, visits, admin_users, guest_access, push_subscriptions.
 */
import { sql } from "@vercel/postgres";
import {
  Apartment,
  ApartmentWithResidents,
  EntryLog,
  GuestAccess,
  GuestAccessWithCreator,
  LoginLog,
  Owner,
  OwnerPushSubscriptionRow,
  PushSubscriptionRow,
  Resident,
  Visit,
  VisitWithApartment,
} from "./types";
import { VISIT_PENDING_MINUTES } from "./visit-constants";

/** Fetch all apartments with their residents (for admin directory and dropdowns). */
export async function getApartmentsWithResidents(): Promise<
  ApartmentWithResidents[]
> {
  const { rows: apartments } = await sql<Apartment>`
    SELECT * FROM apartments ORDER BY unit_number ASC
  `;

  const { rows: residents } = await sql<Resident>`
    SELECT * FROM residents ORDER BY name ASC
  `;

  return apartments.map((apt) => ({
    ...apt,
    residents: residents.filter((r) => r.apartment_id === apt.id),
  }));
}

/** Fetch one apartment by id with its residents (for visit flow and resident context). */
export async function getApartmentById(
  id: string
): Promise<ApartmentWithResidents | null> {
  const { rows } = await sql<Apartment>`
    SELECT * FROM apartments WHERE id = ${id}
  `;
  if (rows.length === 0) return null;

  const { rows: residents } = await sql<Resident>`
    SELECT * FROM residents WHERE apartment_id = ${id} ORDER BY name ASC
  `;

  return { ...rows[0], residents };
}

/** Create a new visit (pending). Used when a visitor submits from the doorbell flow. */
export async function createVisit(
  apartmentId: string,
  visitorName: string,
  visitorMessage: string,
  photoBlobUrl: string
): Promise<Visit> {
  const { rows } = await sql<Visit>`
    INSERT INTO visits (apartment_id, visitor_name, visitor_message, photo_blob_url, status)
    VALUES (${apartmentId}, ${visitorName}, ${visitorMessage}, ${photoBlobUrl}, 'pending')
    RETURNING *
  `;
  return rows[0];
}

/** Get a single visit by id (for status polling and respond flow). */
export async function getVisitById(id: string): Promise<Visit | null> {
  const { rows } = await sql<Visit>`
    SELECT * FROM visits WHERE id = ${id}
  `;
  return rows[0] ?? null;
}

/** Set visit status (unlocked | denied | expired) and optional responder name. */
export async function updateVisitStatus(
  id: string,
  status: Visit["status"],
  respondedBy?: string
): Promise<void> {
  if (respondedBy) {
    await sql`
      UPDATE visits SET status = ${status}, responded_by = ${respondedBy} WHERE id = ${id}
    `;
  } else {
    await sql`
      UPDATE visits SET status = ${status} WHERE id = ${id}
    `;
  }
}

/** List visits with apartment unit/display_name; optional filter by apartmentId and/or status. */
export async function getVisitsByApartment(
  apartmentId?: string,
  status?: string,
  limit = 50,
  offset = 0
): Promise<VisitWithApartment[]> {
  if (apartmentId && status) {
    const { rows } = await sql<VisitWithApartment>`
      SELECT v.*, a.unit_number, a.display_name
      FROM visits v
      JOIN apartments a ON v.apartment_id = a.id
      WHERE v.apartment_id = ${apartmentId} AND v.status = ${status}
      ORDER BY v.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return rows;
  }
  if (apartmentId) {
    const { rows } = await sql<VisitWithApartment>`
      SELECT v.*, a.unit_number, a.display_name
      FROM visits v
      JOIN apartments a ON v.apartment_id = a.id
      WHERE v.apartment_id = ${apartmentId}
      ORDER BY v.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return rows;
  }
  if (status) {
    const { rows } = await sql<VisitWithApartment>`
      SELECT v.*, a.unit_number, a.display_name
      FROM visits v
      JOIN apartments a ON v.apartment_id = a.id
      WHERE v.status = ${status}
      ORDER BY v.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return rows;
  }
  const { rows } = await sql<VisitWithApartment>`
    SELECT v.*, a.unit_number, a.display_name
    FROM visits v
    JOIN apartments a ON v.apartment_id = a.id
    ORDER BY v.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  return rows;
}

/** Valid IANA-style timezone for DB use (e.g. America/Los_Angeles). Defaults to Pacific if invalid. */
function sanitizeTimeZone(tz: string | null | undefined): string {
  if (typeof tz !== "string" || tz.length > 50) return "America/Los_Angeles";
  if (!/^[A-Za-z0-9_\/+-]+$/.test(tz)) return "America/Los_Angeles";
  return tz;
}

/** List visits created on the current calendar day in the given timezone. Used for admin "Visits today" box. */
export async function getVisitsToday(
  limit = 50,
  timeZone = "America/Los_Angeles"
): Promise<VisitWithApartment[]> {
  const tz = sanitizeTimeZone(timeZone);
  const { rows } = await sql<VisitWithApartment>`
    SELECT v.*, a.unit_number, a.display_name
    FROM visits v
    JOIN apartments a ON v.apartment_id = a.id
    WHERE (v.created_at AT TIME ZONE ${tz})::date = (NOW() AT TIME ZONE ${tz})::date
    ORDER BY v.created_at DESC
    LIMIT ${limit}
  `;
  return rows;
}

/** Create apartment (unit_number, display_name). */
export async function createApartment(
  unitNumber: string,
  displayName: string
): Promise<Apartment> {
  const { rows } = await sql<Apartment>`
    INSERT INTO apartments (unit_number, display_name)
    VALUES (${unitNumber}, ${displayName})
    RETURNING *
  `;
  return rows[0];
}

export async function updateApartment(
  id: string,
  unitNumber: string,
  displayName: string
): Promise<Apartment> {
  const { rows } = await sql<Apartment>`
    UPDATE apartments SET unit_number = ${unitNumber}, display_name = ${displayName}
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0];
}

export async function deleteApartment(id: string): Promise<void> {
  await sql`DELETE FROM residents WHERE apartment_id = ${id}`;
  await sql`DELETE FROM visits WHERE apartment_id = ${id}`;
  await sql`DELETE FROM apartments WHERE id = ${id}`;
}

export async function createResident(
  apartmentId: string,
  name: string,
  phoneNumber: string
): Promise<Resident> {
  const { rows } = await sql<Resident>`
    INSERT INTO residents (apartment_id, name, phone_number)
    VALUES (${apartmentId}, ${name}, ${phoneNumber})
    RETURNING *
  `;
  return rows[0];
}

export async function deleteResident(id: string): Promise<void> {
  await sql`DELETE FROM residents WHERE id = ${id}`;
}

export async function getAdminByEmail(email: string) {
  const { rows } = await sql`
    SELECT * FROM admin_users WHERE email = ${email}
  `;
  return rows[0] ?? null;
}

export async function getResidentsByPhone(
  phoneNumber: string
): Promise<Resident[]> {
  const { rows } = await sql<Resident>`
    SELECT * FROM residents WHERE phone_number = ${phoneNumber}
  `;
  return rows;
}

export async function expireOldVisits(): Promise<void> {
  const interval = `${VISIT_PENDING_MINUTES} minutes`;
  await sql`
    UPDATE visits SET status = 'expired'
    WHERE status = 'pending' AND created_at < NOW() - INTERVAL ${interval}
  `;
}

export async function getResidentByPinHash(
  pinHash: string
): Promise<(Resident & { apartment_id: string }) | null> {
  const { rows } = await sql<Resident>`
    SELECT * FROM residents WHERE pin_hash = ${pinHash}
  `;
  return rows[0] ?? null;
}

/** Normalize name for lookup: trim and collapse spaces, lower case. */
function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Find resident by full name (e.g. "First Last") and PIN hash. Name comparison is case-insensitive and space-normalized. */
export async function getResidentByNameAndPinHash(
  fullName: string,
  pinHash: string
): Promise<(Resident & { apartment_id: string }) | null> {
  const normalized = normalizeName(fullName);
  const { rows } = await sql<Resident>`
    SELECT * FROM residents
    WHERE pin_hash = ${pinHash}
    AND LOWER(TRIM(REGEXP_REPLACE(name, '\s+', ' ', 'g'))) = ${normalized}
  `;
  return rows[0] ?? null;
}

/** Find residents by normalized name (for bcrypt-based auth where we can't query by hash). */
export async function getResidentsByName(
  fullName: string
): Promise<Resident[]> {
  const normalized = normalizeName(fullName);
  const { rows } = await sql<Resident>`
    SELECT * FROM residents
    WHERE LOWER(TRIM(REGEXP_REPLACE(name, '\s+', ' ', 'g'))) = ${normalized}
    AND pin_hash IS NOT NULL
  `;
  return rows;
}

/** Get all non-expired guests (for bcrypt-based auth where we can't query by hash). */
export async function getActiveGuests(): Promise<GuestAccess[]> {
  const { rows } = await sql<GuestAccess>`
    SELECT * FROM guest_access
    WHERE expires_at > NOW()
    AND pin_hash IS NOT NULL
  `;
  return rows;
}

/** Get all guest PIN hashes (for uniqueness checking during PIN generation). */
export async function getAllGuestPinHashes(): Promise<string[]> {
  const { rows } = await sql<{ pin_hash: string }>`
    SELECT pin_hash FROM guest_access WHERE pin_hash IS NOT NULL
  `;
  return rows.map((r) => r.pin_hash);
}

/** Get all resident PIN hashes (for uniqueness). */
export async function getAllResidentPinHashes(): Promise<string[]> {
  const { rows } = await sql<{ pin_hash: string }>`
    SELECT pin_hash FROM residents WHERE pin_hash IS NOT NULL
  `;
  return rows.map((r) => r.pin_hash);
}

/** Get all owner PIN hashes (for uniqueness). */
export async function getAllOwnerPinHashes(): Promise<string[]> {
  const { rows } = await sql<{ pin_hash: string }>`
    SELECT pin_hash FROM owners WHERE pin_hash IS NOT NULL
  `;
  return rows.map((r) => r.pin_hash);
}

export async function setResidentPin(
  residentId: string,
  pinHash: string
): Promise<void> {
  await sql`
    UPDATE residents SET pin_hash = ${pinHash} WHERE id = ${residentId}
  `;
}

export async function clearResidentPin(residentId: string): Promise<void> {
  await sql`
    UPDATE residents SET pin_hash = NULL WHERE id = ${residentId}
  `;
}

export async function getResidentById(id: string): Promise<Resident | null> {
  const { rows } = await sql<Resident>`
    SELECT * FROM residents WHERE id = ${id}
  `;
  return rows[0] ?? null;
}

export async function updateResidentProfile(
  residentId: string,
  updates: { name?: string; phone_number?: string }
): Promise<void> {
  if (updates.name !== undefined) {
    await sql`UPDATE residents SET name = ${updates.name.trim()} WHERE id = ${residentId}`;
  }
  if (updates.phone_number !== undefined) {
    await sql`UPDATE residents SET phone_number = ${updates.phone_number.trim()} WHERE id = ${residentId}`;
  }
}

export async function createGuestAccess(
  name: string,
  pinHash: string,
  expiresAt: string,
  createdByResidentId?: string | null,
  apartmentId?: string | null,
  createdByOwnerId?: string | null
): Promise<GuestAccess> {
  const { rows } = await sql<GuestAccess>`
    INSERT INTO guest_access (name, pin_hash, expires_at, created_by_resident_id, apartment_id, created_by_owner_id)
    VALUES (${name}, ${pinHash}, ${expiresAt}, ${createdByResidentId ?? null}, ${apartmentId ?? null}, ${createdByOwnerId ?? null})
    RETURNING *
  `;
  return rows[0];
}

export async function getGuestAccessList(): Promise<GuestAccess[]> {
  const { rows } = await sql<GuestAccess>`
    SELECT * FROM guest_access ORDER BY created_at DESC
  `;
  return rows;
}

/** All guests with creator info for admin aggregated view. */
export async function getGuestAccessListWithCreator(): Promise<GuestAccessWithCreator[]> {
  const { rows } = await sql<GuestAccessWithCreator>`
    SELECT g.*, r.name AS created_by_name, a.display_name AS apartment_display
    FROM guest_access g
    LEFT JOIN residents r ON g.created_by_resident_id = r.id
    LEFT JOIN apartments a ON g.apartment_id = a.id
    ORDER BY g.created_at DESC
  `;
  return rows;
}

/** Guest pins created by a specific resident. */
export async function getGuestsByResidentId(residentId: string): Promise<GuestAccess[]> {
  const { rows } = await sql<GuestAccess>`
    SELECT * FROM guest_access
    WHERE created_by_resident_id = ${residentId}
    ORDER BY created_at DESC
  `;
  return rows;
}

/** Guest pins created by a specific owner. */
export async function getGuestsByOwnerId(ownerId: string): Promise<GuestAccess[]> {
  const { rows } = await sql<GuestAccess>`
    SELECT * FROM guest_access
    WHERE created_by_owner_id = ${ownerId}
    ORDER BY created_at DESC
  `;
  return rows;
}

export async function getGuestByPinHash(
  pinHash: string
): Promise<GuestAccess | null> {
  const { rows } = await sql<GuestAccess>`
    SELECT * FROM guest_access WHERE pin_hash = ${pinHash}
  `;
  return rows[0] ?? null;
}

/** Find guest by full name (e.g. "First Last") and PIN hash. Name comparison is case-insensitive and space-normalized. */
export async function getGuestByNameAndPinHash(
  fullName: string,
  pinHash: string
): Promise<GuestAccess | null> {
  const normalized = normalizeName(fullName);
  const { rows } = await sql<GuestAccess>`
    SELECT * FROM guest_access
    WHERE pin_hash = ${pinHash}
    AND LOWER(TRIM(REGEXP_REPLACE(name, '\s+', ' ', 'g'))) = ${normalized}
  `;
  return rows[0] ?? null;
}

export async function getGuestById(
  id: string
): Promise<GuestAccess | null> {
  const { rows } = await sql<GuestAccess>`
    SELECT * FROM guest_access WHERE id = ${id}
  `;
  return rows[0] ?? null;
}

export async function setGuestPin(guestId: string, pinHash: string): Promise<void> {
  await sql`
    UPDATE guest_access SET pin_hash = ${pinHash} WHERE id = ${guestId}
  `;
}

export async function deleteGuestAccess(id: string): Promise<void> {
  await sql`DELETE FROM guest_access WHERE id = ${id}`;
}

/** Owners (name + phone + PIN); linked to apartments via owner_apartments. */
export async function createOwner(
  name: string,
  pinHash: string,
  phoneNumber: string
): Promise<Owner> {
  const { rows } = await sql<Owner>`
    INSERT INTO owners (name, pin_hash, phone_number)
    VALUES (${name}, ${pinHash}, ${phoneNumber}) RETURNING *
  `;
  return rows[0];
}

export async function getOwnerById(id: string): Promise<Owner | null> {
  const { rows } = await sql<Owner>`SELECT * FROM owners WHERE id = ${id}`;
  return rows[0] ?? null;
}

export async function setOwnerPin(ownerId: string, pinHash: string): Promise<void> {
  await sql`
    UPDATE owners SET pin_hash = ${pinHash} WHERE id = ${ownerId}
  `;
}

/** Find owners by exact name match (for login). Name normalized like residents. */
export async function getOwnersByName(fullName: string): Promise<Owner[]> {
  const normalized = normalizeName(fullName);
  const { rows } = await sql<Owner>`
    SELECT * FROM owners
    WHERE LOWER(TRIM(REGEXP_REPLACE(name, '\s+', ' ', 'g'))) = ${normalized}
  `;
  return rows;
}

export async function getOwnerApartmentIds(ownerId: string): Promise<string[]> {
  const { rows } = await sql<{ apartment_id: string }>`
    SELECT apartment_id FROM owner_apartments WHERE owner_id = ${ownerId}
  `;
  return rows.map((r) => r.apartment_id);
}

export async function setOwnerApartmentIds(ownerId: string, apartmentIds: string[]): Promise<void> {
  await sql`DELETE FROM owner_apartments WHERE owner_id = ${ownerId}`;
  for (const aid of apartmentIds) {
    await sql`
      INSERT INTO owner_apartments (owner_id, apartment_id) VALUES (${ownerId}, ${aid})
      ON CONFLICT (owner_id, apartment_id) DO NOTHING
    `;
  }
}

export async function getAllOwners(): Promise<Owner[]> {
  const { rows } = await sql<Owner>`SELECT * FROM owners ORDER BY name ASC`;
  return rows;
}

/** Apartments owned by this owner, with residents. */
export async function getApartmentsByOwnerId(ownerId: string): Promise<ApartmentWithResidents[]> {
  const { rows: aptRows } = await sql<Apartment>`
    SELECT a.id, a.unit_number, a.display_name, a.created_at FROM apartments a
    INNER JOIN owner_apartments oa ON oa.apartment_id = a.id
    WHERE oa.owner_id = ${ownerId}
    ORDER BY a.unit_number ASC
  `;
  if (aptRows.length === 0) return [];
  const residentsByApt = await Promise.all(
    aptRows.map((a) =>
      sql<Resident>`
        SELECT * FROM residents WHERE apartment_id = ${a.id} ORDER BY name ASC
      `.then((r) => r.rows)
    )
  );
  return aptRows.map((a, i) => ({
    ...a,
    residents: residentsByApt[i] ?? [],
  }));
}

export async function updateOwnerName(ownerId: string, name: string): Promise<void> {
  await sql`UPDATE owners SET name = ${name.trim()} WHERE id = ${ownerId}`;
}

export async function updateOwnerPhone(ownerId: string, phoneNumber: string): Promise<void> {
  await sql`UPDATE owners SET phone_number = ${phoneNumber.trim()} WHERE id = ${ownerId}`;
}

export async function deleteOwner(id: string): Promise<void> {
  await sql`DELETE FROM owner_apartments WHERE owner_id = ${id}`;
  await sql`DELETE FROM owner_push_subscriptions WHERE owner_id = ${id}`;
  await sql`DELETE FROM owners WHERE id = ${id}`;
}

export async function addOwnerPushSubscription(
  ownerId: string,
  endpoint: string,
  p256dh: string,
  auth: string
): Promise<void> {
  await sql`
    INSERT INTO owner_push_subscriptions (owner_id, endpoint, p256dh, auth)
    VALUES (${ownerId}, ${endpoint}, ${p256dh}, ${auth})
    ON CONFLICT (endpoint) DO UPDATE SET
      owner_id = ${ownerId},
      p256dh = ${p256dh},
      auth = ${auth}
  `;
}

export async function getPushSubscriptionsByOwnerId(ownerId: string): Promise<OwnerPushSubscriptionRow[]> {
  const { rows } = await sql<OwnerPushSubscriptionRow>`
    SELECT * FROM owner_push_subscriptions WHERE owner_id = ${ownerId}
  `;
  return rows;
}

export async function deleteOwnerPushSubscriptionByOwner(ownerId: string): Promise<void> {
  await sql`DELETE FROM owner_push_subscriptions WHERE owner_id = ${ownerId}`;
}

export async function deleteOwnerPushSubscriptionByEndpoint(endpoint: string): Promise<void> {
  await sql`DELETE FROM owner_push_subscriptions WHERE endpoint = ${endpoint}`;
}

export async function addPushSubscription(
  residentId: string,
  endpoint: string,
  p256dh: string,
  auth: string
): Promise<void> {
  await sql`
    INSERT INTO push_subscriptions (resident_id, endpoint, p256dh, auth)
    VALUES (${residentId}, ${endpoint}, ${p256dh}, ${auth})
    ON CONFLICT (endpoint) DO UPDATE SET
      resident_id = ${residentId},
      p256dh = ${p256dh},
      auth = ${auth}
  `;
}

export async function getPushSubscriptionsByResidentId(
  residentId: string
): Promise<PushSubscriptionRow[]> {
  const { rows } = await sql<PushSubscriptionRow>`
    SELECT * FROM push_subscriptions WHERE resident_id = ${residentId}
  `;
  return rows;
}

export async function getPushSubscriptionsForApartment(
  apartmentId: string
): Promise<PushSubscriptionRow[]> {
  const { rows } = await sql<PushSubscriptionRow>`
    SELECT ps.* FROM push_subscriptions ps
    INNER JOIN residents r ON r.id = ps.resident_id
    WHERE r.apartment_id = ${apartmentId}
  `;
  return rows;
}

export async function deletePushSubscriptionByResident(
  residentId: string
): Promise<void> {
  await sql`DELETE FROM push_subscriptions WHERE resident_id = ${residentId}`;
}

export async function deletePushSubscriptionByEndpoint(
  endpoint: string
): Promise<void> {
  await sql`DELETE FROM push_subscriptions WHERE endpoint = ${endpoint}`;
}

/** Create an entry log record for a door unlock. */
export async function createEntryLog(
  actorName: string,
  actorType: "resident" | "guest" | "owner",
  apartmentId?: string,
  guestAccessId?: string
): Promise<void> {
  if (guestAccessId != null) {
    await sql`
      INSERT INTO entry_log (actor_name, actor_type, guest_access_id)
      VALUES (${actorName}, ${actorType}, ${guestAccessId})
    `;
  } else if (apartmentId) {
    await sql`
      INSERT INTO entry_log (actor_name, actor_type, apartment_id)
      VALUES (${actorName}, ${actorType}, ${apartmentId})
    `;
  } else {
    await sql`
      INSERT INTO entry_log (actor_name, actor_type)
      VALUES (${actorName}, ${actorType})
    `;
  }
}

/** Get entry log records for an apartment (or all if no apartmentId). */
export async function getEntryLogs(
  apartmentId?: string,
  limit = 50,
  offset = 0
): Promise<EntryLog[]> {
  if (apartmentId) {
    const { rows } = await sql<EntryLog>`
      SELECT * FROM entry_log
      WHERE apartment_id = ${apartmentId}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return rows;
  }
  const { rows } = await sql<EntryLog>`
    SELECT * FROM entry_log
    ORDER BY created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  return rows;
}

/** Get entry log records for a list of apartments (e.g. owner's units only). */
export async function getEntryLogsForApartments(
  apartmentIds: string[],
  limit = 50,
  offset = 0
): Promise<EntryLog[]> {
  if (apartmentIds.length === 0) return [];
  const perApt = await Promise.all(
    apartmentIds.map((aid) =>
      sql<EntryLog>`
        SELECT * FROM entry_log WHERE apartment_id = ${aid}
        ORDER BY created_at DESC LIMIT ${limit + offset}
      `.then((r) => r.rows)
    )
  );
  const merged = perApt.flat().sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  return merged.slice(offset, offset + limit);
}

/** Get entry log records for guests created by this owner (owner's guest codes only). */
export async function getEntryLogsForOwnerGuests(
  ownerId: string,
  limit = 50,
  offset = 0
): Promise<EntryLog[]> {
  const { rows } = await sql<EntryLog>`
    SELECT el.id, el.actor_name, el.actor_type, el.apartment_id, el.guest_access_id, el.created_at
    FROM entry_log el
    INNER JOIN guest_access ga ON ga.id = el.guest_access_id AND ga.created_by_owner_id = ${ownerId}
    ORDER BY el.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  return rows;
}

/** Get entry log records for guests created by this resident (resident's guest codes only). */
export async function getEntryLogsForResidentGuests(
  residentId: string,
  limit = 50,
  offset = 0
): Promise<EntryLog[]> {
  const { rows } = await sql<EntryLog>`
    SELECT el.id, el.actor_name, el.actor_type, el.apartment_id, el.guest_access_id, el.created_at
    FROM entry_log el
    INNER JOIN guest_access ga ON ga.id = el.guest_access_id AND ga.created_by_resident_id = ${residentId}
    ORDER BY el.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  return rows;
}

/** Create a login audit log entry. */
export async function createLoginLog(
  userId: string,
  userName: string,
  userRole: string,
  ipAddress?: string | null
): Promise<void> {
  await sql`
    INSERT INTO login_log (user_id, user_name, user_role, ip_address)
    VALUES (${userId}, ${userName}, ${userRole}, ${ipAddress ?? null})
  `;
}

/** Get login log entries (for admin audit view). */
export async function getLoginLogs(
  limit = 50,
  offset = 0
): Promise<LoginLog[]> {
  const { rows } = await sql<LoginLog>`
    SELECT * FROM login_log
    ORDER BY created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
  return rows;
}

/** Record that the door was just unlocked (shared state for all resident dashboards). */
export async function recordDoorUnlock(): Promise<void> {
  await sql`UPDATE door_state SET last_unlocked_at = NOW() WHERE id = 1`;
}

/** Get the last time the door was unlocked (for door-state API). */
export async function getLastDoorUnlockAt(): Promise<Date | null> {
  const { rows } = await sql<{ last_unlocked_at: string }>`
    SELECT last_unlocked_at FROM door_state WHERE id = 1
  `;
  if (!rows[0]) return null;
  return new Date(rows[0].last_unlocked_at);
}

export interface DoorHealth {
  status: "ok" | "error" | "unknown";
  lastError: string | null;
  lastErrorAt: string | null;
  lastOkAt: string | null;
}

/** Get door health status from door_state (last error, last success). */
export async function getDoorHealth(): Promise<DoorHealth> {
  const { rows } = await sql<{
    last_shelly_error: string | null;
    last_shelly_error_at: string | null;
    last_shelly_ok_at: string | null;
  }>`
    SELECT last_shelly_error, last_shelly_error_at, last_shelly_ok_at
    FROM door_state WHERE id = 1
  `;
  const r = rows[0];
  if (!r) {
    return { status: "unknown", lastError: null, lastErrorAt: null, lastOkAt: null };
  }
  const hasError = r.last_shelly_error != null && r.last_shelly_error_at != null;
  const hasOk = r.last_shelly_ok_at != null;
  let status: DoorHealth["status"] = "unknown";
  if (hasError && hasOk) {
    status = new Date(r.last_shelly_error_at!) > new Date(r.last_shelly_ok_at!) ? "error" : "ok";
  } else if (hasError) status = "error";
  else if (hasOk) status = "ok";
  return {
    status,
    lastError: r.last_shelly_error ?? null,
    lastErrorAt: r.last_shelly_error_at ?? null,
    lastOkAt: r.last_shelly_ok_at ?? null,
  };
}

/** Record a Shelly API error (e.g. unlock failed). */
export async function recordShellyError(errorMessage: string): Promise<void> {
  await sql`
    UPDATE door_state
    SET last_shelly_error = ${errorMessage}, last_shelly_error_at = NOW()
    WHERE id = 1
  `;
}

/** Record a successful Shelly operation (e.g. unlock succeeded). */
export async function recordShellySuccess(): Promise<void> {
  await sql`
    UPDATE door_state
    SET last_shelly_ok_at = NOW(), last_shelly_error = NULL, last_shelly_error_at = NULL
    WHERE id = 1
  `;
}

/** Get all owner push subscriptions (for Shelly error alerts). */
export async function getAllOwnerPushSubscriptions(): Promise<OwnerPushSubscriptionRow[]> {
  const { rows } = await sql<OwnerPushSubscriptionRow>`
    SELECT * FROM owner_push_subscriptions
  `;
  return rows;
}
