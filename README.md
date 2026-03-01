# Smart Door Buzzer

Smart entry system for a multi-unit building. Set `BUILDING_NAME` to customize the building name displayed throughout the app. Visitors ring the doorbell via a web app; residents get notified via web push and can unlock the door or deny entry. Admins manage apartments, residents, and temporary guests.

## Get Started
First, fork this repository. From there, you can make any customizations to make this system work for your use case. You can do simple things like adding icons to src/app for a custom look all the way to adding new screens and data collection.

### Example improvement - adding icons
To add a custom webpage icon and mobile icon, add files `src/app/icon.png` and `src/app/apple-icon.png` with your desired look.

## Features

- **Visitor flow**: QR → directory → select unit → name + optional message → take photo (with front/back camera flip) or skip photo → submit. Visitor sees a waiting screen until the resident responds.
- **Resident portal**: PIN login, view entry logs (visitor requests + all door unlocks with who opened), unlock door (with cooldown), approve/deny pending visits, enable push notifications, change PIN.
- **Guest access**: Time-limited PINs for maintenance etc.; guest login and unlock-only dashboard.
- **Admin**: Apartments and residents (name, phone required; PIN is auto-generated and shown once), guest access (name, expiry; PIN auto-generated), regenerate PIN for residents/guests only. Visitor logs (filter by unit/status). Reset DB and run migrations via protected API.
- **Door hardware**: Shelly relay API to trigger the electric strike (unlock for N seconds).
- **Notifications**: Web push (VAPID) for visitor alerts.

## Tech stack

- **App**: Next.js 16 (App Router), TypeScript, Tailwind CSS
- **Auth**: NextAuth.js v5 (credentials: admin email/password, resident PIN, guest PIN). Route protection uses `src/proxy.ts` (Next.js 16 proxy) so auth runs on the Node.js runtime (required for bcrypt).
- **DB**: Vercel Postgres (Neon)
- **Storage**: Vercel Blob (visitor photos)
- **Hosting**: Vercel

## Environment variables

Set these in Vercel (Settings → Environment Variables) and in `.env.local` for local dev.

| Variable | Required | Description |
|----------|----------|-------------|
| `BUILDING_NAME` | Optional | Building name shown in the UI, notifications, and manifest (default: "My Building") |
| `POSTGRES_URL` | Yes | Vercel Postgres connection string |
| `NEXTAUTH_SECRET` | Yes | Random string for session signing (e.g. `openssl rand -base64 32`) |
| `NEXTAUTH_URL` | Yes | App URL (e.g. `https://your-app.vercel.app` or `http://localhost:3000`) |
| `MIGRATION_SECRET` | For migrate/reset | Bearer token to call `/api/migrate` and `/api/migrate/reset` |
| `ADMIN_EMAIL` | For migrate | Email of the initial admin (created when migrate runs) |
| `ADMIN_PASSWORD` | For migrate | Password for the initial admin |
| `BLOB_READ_WRITE_TOKEN` | For photos | Vercel Blob token (visitor photos) |
| `SHELLY_HOST` | For door | e.g. `https://shelly-250-eu.shelly.cloud` |
| `SHELLY_AUTH_KEY` | For door | Shelly Cloud API key |
| `SHELLY_DEVICE_ID` | For door | Device ID for the relay |
| `VAPID_PUBLIC_KEY` | For push | Web push VAPID public key (`npm run push-keys`) |
| `VAPID_PRIVATE_KEY` | For push | Web push VAPID private key |
| `VAPID_SUBJECT` | For push | Optional. JWT subject; must be `mailto:email@domain` or `https://...` (e.g. your app URL). Default `mailto:support@example.com`. Set in Vercel so the app is identified as sender. Apple rejects invalid subjects (e.g. `.local`). |
| `ADMIN_HELP_NAME` | Optional | Full name shown on resident help banner (e.g. "Jane Smith"); first name is used in "Contact &lt;first name&gt; at … for help". |
| `ADMIN_HELP_PHONE` | Optional | Phone number for resident help banner; shown as a clickable `tel:` link. |
## Local setup

```bash
npm install
cp .env.example .env.local   # then fill in POSTGRES_URL, NEXTAUTH_SECRET, NEXTAUTH_URL, etc.
npm run dev
```

Run migration once (with `MIGRATION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` set):

**Option A – against current local code (no deploy):**  
1. In `.env.local`, set `POSTGRES_URL` (and other env) to the database you want to migrate (e.g. copy from Vercel).
2. Start the app: `npm run dev`.
3. In another terminal, run the migration (uses the code in your repo right now):

```bash
MIGRATION_SECRET=your_secret npm run migrate:local
```

Or with curl:

```bash
curl -X POST "http://localhost:3000/api/migrate" \
  -H "Authorization: Bearer YOUR_MIGRATION_SECRET"
```

**Option B – against deployed app:**  
Deploy first, then call your real app URL (see Deployment section).

## Deployment (Vercel)

1. Connect the repo to Vercel and add env vars.
2. Set **`NEXTAUTH_URL`** to your app’s full URL (e.g. `https://1180-jackson.vercel.app`). Use your real app URL (not a placeholder like `yourdomain.vercel.app`), or sign-in redirects and CSRF can break (MissingCSRF, wrong domain). It must match the URL you use so the session cookie is valid.
3. Deploy. Then run migration (and optionally create admin) by calling the migrate endpoint with your secret.
4. Optional: Add Vercel Blob store and `BLOB_READ_WRITE_TOKEN`; generate VAPID keys (`npm run push-keys`) and set them for push notifications.

The production build uses **webpack** (`next build --webpack`) for compatibility with Vercel’s deployment pipeline. If you see “We encountered an internal error” during *Deploying outputs*, try **Redeploy** → **Clear build cache and redeploy** in the Vercel dashboard. The app uses `proxy.ts` (not `middleware.ts`) so auth runs on the Node.js runtime and avoids Edge/bcryptjs conflicts that can break the deploy step.

## Migrate and reset

- **Create/update schema and create admin user**  
  `POST /api/migrate`  
  Header: `Authorization: Bearer <MIGRATION_SECRET>`  
  Requires: `MIGRATION_SECRET`; optional `ADMIN_EMAIL` and `ADMIN_PASSWORD` to upsert an admin.

- **Reset database (clear all data, keep schema)**  
  `POST /api/migrate/reset`  
  Header: `Authorization: Bearer <MIGRATION_SECRET>`  
  Runs migrate first so all tables exist, then truncates every table. After reset, run migrate again if you need to recreate the admin.

- **Drop all tables (remove schema)**  
  `POST /api/migrate/drop`  
  Header: `Authorization: Bearer <MIGRATION_SECRET>`  
  Drops every app table. Call `POST /api/migrate` afterward to recreate the schema and optionally create the admin.

**Upgrading from old schema (tenants → residents):** The app now uses `residents` and `resident_id` instead of `tenants` and `tenant_id`. If you have an existing database with the old schema, nuke it (drop all tables or use a new database), then run migrate to create the new schema.

## Routes overview

| Path | Who | Description |
|------|-----|-------------|
| `/` | Public | Building directory (list units/residents); start visit flow |
| `/visit/[apartmentId]` | Public | Visitor: name, message, photo, submit |
| `/visit/[apartmentId]/waiting/[visitId]` | Public | Visitor waiting screen (poll status) |
| `/admin/login` | Public | Admin sign-in |
| `/admin/*` | Admin | Dashboard, apartments, residents, guests, logs |
| `/resident/login` | Public | Resident PIN sign-in |
| `/resident/*` | Resident | Dashboard, unlock, logs, push, change PIN |
| `/guest/login` | Public | Guest PIN sign-in |
| `/guest/*` | Guest | Unlock-only dashboard |

## API reference

- **POST /api/visits** – Create visit (visitor flow). Body: `apartmentId`, `visitorName`, `visitorMessage`, `photoBase64` (optional, empty string to skip). Uploads photo to Blob if provided, creates visit, sends push to residents. Returns `visit`, `notified`, `contactHints`.
- **GET /api/visits/[id]/status** – Public visit status (pending | unlocked | denied | expired). Used by waiting page.
- **GET /api/admin/apartments**, **POST/PUT/DELETE /api/admin/apartments**, **.../[id]** – Apartments CRUD.
- **GET/POST/DELETE /api/admin/residents** – Residents CRUD. POST body: `apartmentId`, `name`, `phoneNumber` (required). PIN is auto-generated and returned in the response once.
- **POST /api/admin/residents/pin** – Regenerate resident PIN. Body: `residentId`. Returns `{ pin }` once.
- **GET/DELETE /api/admin/guests**, **POST /api/admin/guests** – Guest access CRUD. POST body: `name`, `expiresAt`. PIN is auto-generated and returned once.
- **POST /api/admin/guests/pin** – Regenerate guest PIN. Body: `guestId`. Returns `{ pin }` once.
- **GET /api/admin/visits** – List visits (query: `apartmentId`, `status`).
- **POST /api/resident/unlock** – Resident unlocks door (Shelly). Records unlock time for shared door state. Logs entry (actor name + type) in `entry_log`.
- **GET /api/resident/door-state** – Resident-only. Returns shared door state: `{ state, countdown, cooldown, unlockedAt }` for the unlock UI (unlockedAt is ISO string or null).
- **GET /api/resident/visits** – Resident's visits, `entryLogs` (all door unlocks for the apartment), and `pushEnabled` flag.
- **POST /api/resident/visits/[id]/respond** – Resident approve/deny visit. Body: `action: "unlock" | "deny"`. Updates visit status and triggers unlock if unlock. Logs entry in `entry_log`.
- **GET/POST/DELETE /api/resident/push-subscription** – Resident push subscription (opt-in).
- **PUT /api/resident/pin** – Resident change PIN. Body: `currentPin`, `newPin`.
- **GET /api/push/vapid-public** – Public VAPID key for push subscribe.
- **POST /api/guest/unlock** – Guest unlocks door (Shelly). Records unlock time for shared door state. Logs entry in `entry_log`.
- **GET /api/guest/door-state** – Guest-only. Returns shared door state: `{ state, countdown, cooldown, unlockedAt }` for the unlock UI (unlockedAt is ISO string or null).
- **POST /api/migrate** – Run migrations and optionally create admin (see above).
- **POST /api/migrate/reset** – Migrate then truncate all tables (see above).

## Database schema (high level)

- **apartments** – unit_number, display_name
- **residents** – apartment_id, name, phone_number, pin_hash
- **visits** – apartment_id, visitor_name, visitor_message, photo_blob_url, status, responded_by, created_at
- **admin_users** – email, password_hash
- **guest_access** – name, pin_hash, expires_at
- **push_subscriptions** – resident_id, endpoint, p256dh, auth (Web Push subscription)
- **entry_log** – actor_name, actor_type (`resident` | `guest`), apartment_id (nullable). Logs every door unlock regardless of whether a visit triggered it.
- **door_state** – single row (id = 1), last_unlocked_at; used so resident and guest dashboards share lock state and cooldown.

All IDs are UUIDs. Status for visits: `pending` | `unlocked` | `denied` | `expired`. Pending visits expire after 2 minutes.

## PIN rules

- **Resident PIN**
  - **Set by**: Admin only, and only via **auto-generation**. When an admin adds a resident, a 6-digit PIN is generated and shown once; the admin shares it with the resident.
  - **Change by admin**: Not allowed. Admin can only **Regenerate** (new random PIN), which replaces the existing PIN. The new PIN is shown once.
  - **Change by resident**: Residents can change their own PIN in the resident portal (current PIN + new PIN). The resident chooses the new PIN.
- **Guest PIN**
  - **Set by**: Admin only, and only via **auto-generation**. When an admin adds a guest (name + expiry), a 6-digit PIN is generated and shown once.
  - **Change by admin**: Regenerate only (same as resident). No manual PIN entry.
- **Format**: PINs are 4 or 6 numeric digits (resident/guest choose when changing; admin-generated PINs are 6 digits). Stored as SHA-256 hash; plain PIN is never stored and is only shown in the UI once after create/regenerate.

## Push notifications

**How to get VAPID keys**

1. In the project directory run: **`npm run push-keys`**
2. The script prints two lines, for example:
   - `VAPID_PUBLIC_KEY=BEl62...`
   - `VAPID_PRIVATE_KEY=xyz123...`
3. In Vercel: **Settings → Environment Variables**. Add:
   - `VAPID_PUBLIC_KEY` = the public key (paste the full value)
   - `VAPID_PRIVATE_KEY` = the private key (paste the full value)
4. Redeploy the app so the new env vars are used.

Then:

- Resident adds the site to the home screen and opens the resident dashboard, then taps “Enable” under Push Notifications. Browser prompts; subscription is stored and used when a visit is created.
- Service worker (`/sw.js` route) receives push and shows a notification; clicking opens the resident dashboard (or visit deep link).

**Troubleshooting push**

- **“Push not supported” on phone (e.g. iPhone)**  
  On iOS, push only works when the app is opened **from the Home Screen** (not from Safari or an in-app browser). Add the site to the Home Screen (Share → Add to Home Screen), then open that icon and enable push from the resident dashboard.
- **Enabled on laptop but no notification when someone rings**  
  Ensure the site has notification permission (browser settings / site permissions). Some browsers don’t show notifications when the tab is in focus — try with the resident tab in the background or minimized. Check Vercel function logs for “Push failed for subscription” to see send errors.
- **Why push sends might fail (Vercel logs)**  
  - **403 BadJwtToken** (e.g. from Apple web push) — (1) VAPID keys don’t match the subscription. Ensure `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in Vercel are the exact pair from one `npm run push-keys` run. If you ever rotated keys, every resident must open the app, tap Disable under Push Notifications, then Enable again. (2) **Invalid VAPID subject**: Apple requires subject `mailto:user@domain` or `https://...`. Set `VAPID_SUBJECT` in Vercel (e.g. `https://your-app.vercel.app` or `mailto:you@yourdomain.com`), redeploy; no need to re-enable push.  
  - **410 Gone / 404** — Subscription expired or invalid (user cleared site data, or browser unregistered). Resident should open the dashboard and tap Disable then Enable again to create a new subscription.  
  - **401 Unauthorized** — VAPID key mismatch (see 403 BadJwtToken above).  
  - **413 Payload too large** — Payload is too big; we send a small JSON, so this is rare.  
  - **Network / timeout** — Push service (e.g. FCM) unreachable from Vercel; retries may help.  
  When push fails, the visitor still sees the resident's masked phone number so they can call.

## Door (Shelly)

Configure `SHELLY_HOST`, `SHELLY_AUTH_KEY`, `SHELLY_DEVICE_ID`. Unlock is a POST to the Shelly Cloud API to set the switch on with `toggle_after` (seconds) so the strike re-locks automatically. Unlock duration is 5 seconds; after that a 10-second cooldown prevents repeated unlocks. The last unlock time is stored in `door_state` so all resident and guest dashboards show the same state (open/countdown/cooldown). The unlock UI uses a shared **UnlockDoor** component: when idle the ring pulses (30–60% brightness); on tap it transitions to full brightness and the ring drains over 5 seconds. For the user who triggered unlock, the ring and countdown are driven from the moment the API returns (`displayUnlockAt`) so they stay in sync.

## Code documentation

- **README.md** (this file): Setup, env vars, APIs, and schema overview.
- **src/proxy.ts**: Next.js 16 proxy (replaces middleware); protects `/admin`, `/resident`, `/guest` routes and redirects unauthenticated users to the correct login.
- **src/lib/*.ts**: JSDoc on modules and exported functions (db, auth, door, pin, push, shelly, migrate, types). **src/lib/door.ts** also exports `applyUnlockSuccess()`, `getDisplayUnlockAt()`, and door-state types for the unlock flow.
- **src/app/api/**/route.ts**: One-line description at the top of each route (purpose and auth).
- **src/lib/types.ts**: Interfaces for apartments, residents, visits, admin, guests, push subscriptions.
- **src/components/UnlockDoor.tsx**: Shared unlock UI (ring, countdown, pulsating glow when idle). Accepts `displayUnlockAt` so the ring and countdown stay in sync; use `getDisplayUnlockAt()` from `lib/door` with `useLocalDisplayStart()`.
- **src/hooks/useDoorState.ts**: Door state and polling for resident/guest dashboards. **useLocalDisplayStart(doorState)** clears when not open; use with **applyUnlockSuccess()** after unlock API success so the ring starts at full and drains smoothly.
