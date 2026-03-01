/**
 * Shared TypeScript types (DB entities and API payloads).
 */

export interface Apartment {
  id: string;
  unit_number: string;
  display_name: string;
  created_at: string;
}

export interface Resident {
  id: string;
  apartment_id: string;
  name: string;
  phone_number: string;
  pin_hash: string | null;
  created_at: string;
}

export interface Visit {
  id: string;
  apartment_id: string;
  visitor_name: string;
  visitor_message: string;
  photo_blob_url: string;
  status: "pending" | "unlocked" | "denied" | "expired";
  responded_by: string | null;
  created_at: string;
}

export interface AdminUser {
  id: string;
  email: string;
  password_hash: string;
}

export interface ApartmentWithResidents extends Apartment {
  residents: Resident[];
}

export interface VisitWithApartment extends Visit {
  unit_number: string;
  display_name: string;
}

export interface Owner {
  id: string;
  name: string;
  phone_number: string;
  pin_hash: string;
  created_at: string;
}

export interface GuestAccess {
  id: string;
  name: string;
  pin_hash: string;
  expires_at: string;
  created_at: string;
  created_by_resident_id: string | null;
  apartment_id: string | null;
  created_by_owner_id: string | null;
}

/** Guest with optional creator info for admin list. */
export interface GuestAccessWithCreator extends GuestAccess {
  created_by_name?: string | null;
  apartment_display?: string | null;
}

export interface EntryLog {
  id: string;
  actor_name: string;
  actor_type: "resident" | "guest" | "owner";
  apartment_id: string | null;
  guest_access_id: string | null;
  created_at: string;
}

export interface LoginLog {
  id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  ip_address: string | null;
  created_at: string;
}

export interface PushSubscriptionRow {
  id: string;
  resident_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
}

export interface OwnerPushSubscriptionRow {
  id: string;
  owner_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: string;
}
