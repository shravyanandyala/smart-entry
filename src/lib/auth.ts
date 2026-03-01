/**
 * NextAuth.js v5 config: admin (email/password), resident (PIN), guest (PIN + expiry).
 * Session: JWT, long-lived with sliding expiration. Role-based access in authorized().
 * Unauthenticated users hitting /resident or /guest are sent to their login, not admin login.
 */
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { headers } from "next/headers";
import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { getAdminByEmail, getResidentsByName, getApartmentById, getActiveGuests, getOwnersByName, createLoginLog } from "@/lib/db";
import { verifyPin, normalizePinToSixDigits } from "@/lib/pin";

/** Find the first record whose pin_hash matches the given plain PIN (bcrypt compare). */
async function findMatchingPin<T extends { pin_hash: string | null }>(
  candidates: T[],
  pin: string
): Promise<T | null> {
  for (const candidate of candidates) {
    if (!candidate.pin_hash) continue;
    if (await verifyPin(pin, candidate.pin_hash)) return candidate;
  }
  return null;
}

/** Session lifetime: 30 days. Refreshed on use via sliding expiration. */
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [
    Credentials({
      id: "admin",
      name: "Admin",
      credentials: {
        email: {},
        password: {},
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        const admin = await getAdminByEmail(email);
        if (!admin) return null;

        const valid = await compare(password, admin.password_hash);
        if (!valid) return null;

        return { id: admin.id, email: admin.email, role: "admin" };
      },
    }),
    Credentials({
      id: "resident",
      name: "Resident",
      credentials: {
        firstName: {},
        lastName: {},
        pin: {},
      },
      async authorize(credentials) {
        const firstName = credentials?.firstName as string | undefined;
        const lastName = credentials?.lastName as string | undefined;
        const pin = credentials?.pin as string | undefined;
        // Normalize name: trim and collapse any Unicode whitespace (Safari autofill can use different spaces)
        const norm = (s: string) => (s ?? "").trim().replace(/\s+/g, " ");
        const first = norm(firstName ?? "");
        const last = norm(lastName ?? "");
        if (!first || !last) return null;

        const pinSix = normalizePinToSixDigits(pin);
        if (!pinSix) return null;

        const fullName = `${first} ${last}`.trim();
        const candidates = await getResidentsByName(fullName);
        const resident = await findMatchingPin(candidates, pinSix);
        if (!resident) return null;

        const apartment = await getApartmentById(resident.apartment_id);

        return {
          id: resident.id,
          name: resident.name,
          role: "resident",
          apartmentId: resident.apartment_id,
          apartmentName: apartment?.display_name || apartment?.unit_number || "",
        };
      },
    }),
    Credentials({
      id: "guest",
      name: "Guest",
      credentials: {
        pin: {},
      },
      async authorize(credentials) {
        const pin = credentials?.pin as string | undefined;
        const pinSix = normalizePinToSixDigits(pin);
        if (!pinSix) return null;

        const activeGuests = await getActiveGuests();
        const guest = await findMatchingPin(activeGuests, pinSix);
        if (!guest) return null;

        return {
          id: guest.id,
          name: guest.name,
          role: "guest",
          expiresAt: guest.expires_at,
        };
      },
    }),
    Credentials({
      id: "owner",
      name: "Owner",
      credentials: {
        firstName: {},
        lastName: {},
        pin: {},
      },
      async authorize(credentials) {
        const firstName = credentials?.firstName as string | undefined;
        const lastName = credentials?.lastName as string | undefined;
        const pin = credentials?.pin as string | undefined;
        const norm = (s: string) => (s ?? "").trim().replace(/\s+/g, " ");
        const first = norm(firstName ?? "");
        const last = norm(lastName ?? "");
        if (!first || !last) return null;

        const pinSix = normalizePinToSixDigits(pin);
        if (!pinSix) return null;

        const fullName = `${first} ${last}`.trim();
        const candidates = await getOwnersByName(fullName);
        const owner = await findMatchingPin(candidates, pinSix);
        if (!owner) return null;

        return {
          id: owner.id,
          name: owner.name,
          role: "owner",
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE,
  },
  secret: process.env.NEXTAUTH_SECRET,
  useSecureCookies: process.env.NODE_ENV === "production",
  pages: { signIn: "/resident/login" },
  events: {
    async signIn({ user }) {
      const u = user as { id?: string; name?: string; role?: string };
      if (u.id && u.role) {
        try {
          let ipAddress: string | undefined;
          try {
            const h = await headers();
            const forwarded = h.get("x-forwarded-for");
            ipAddress = forwarded ? forwarded.split(",")[0].trim() : (h.get("x-real-ip") ?? undefined);
          } catch {
            ipAddress = undefined;
          }
          await createLoginLog(u.id, u.name || "", u.role, ipAddress);
        } catch (err) {
          console.error("Failed to create login log:", err);
        }
      }
    },
  },
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;

      if (pathname.startsWith("/admin/login")) {
        if (auth?.user?.role === "admin") {
          return Response.redirect(new URL("/admin", request.url));
        }
        return true;
      }
      if (
        pathname.startsWith("/resident/login") ||
        pathname.startsWith("/guest/login") ||
        pathname.startsWith("/owner/login")
      ) {
        if (pathname.startsWith("/resident/login") && auth?.user?.role === "resident") {
          return Response.redirect(new URL("/resident", request.url));
        }
        if (pathname.startsWith("/guest/login") && auth?.user?.role === "guest") {
          return Response.redirect(new URL("/guest", request.url));
        }
        if (pathname.startsWith("/owner/login") && auth?.user?.role === "owner") {
          return Response.redirect(new URL("/owner", request.url));
        }
        return true;
      }

      if (!auth) {
        if (pathname.startsWith("/resident")) {
          return Response.redirect(new URL("/resident/login", request.url));
        }
        if (pathname.startsWith("/guest")) {
          return Response.redirect(new URL("/guest/login", request.url));
        }
        if (pathname.startsWith("/owner")) {
          return Response.redirect(new URL("/owner/login", request.url));
        }
        if (pathname.startsWith("/admin")) {
          return Response.redirect(new URL("/admin/login", request.url));
        }
        return NextResponse.json(null, { status: 404 });
      }

      // Guest path: only guests allowed; if guest code has expired, redirect to login
      if (pathname.startsWith("/guest")) {
        if (auth.user?.role === "guest") {
          const expiresAt = (auth.user as { expiresAt?: string }).expiresAt;
          if (expiresAt && new Date(expiresAt) < new Date()) {
            return Response.redirect(new URL("/guest/login", request.url));
          }
          return true;
        }
        return Response.redirect(new URL("/guest/login", request.url));
      }

      if (pathname.startsWith("/admin")) {
        return auth.user?.role === "admin";
      }

      if (pathname.startsWith("/resident")) {
        return auth.user?.role === "resident";
      }

      if (pathname.startsWith("/owner")) {
        return auth.user?.role === "owner";
      }

      return NextResponse.json(null, { status: 404 });
    },
    jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.role = user.role;
        token.apartmentId = user.apartmentId;
        token.apartmentName = user.apartmentName;
        const u = user as { expiresAt?: string };
        if (u.expiresAt) token.guestExpiresAt = u.expiresAt;
        token.exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
      } else if (token.exp && trigger !== "signIn") {
        // Sliding expiration: extend session when past halfway, so it effectively never expires with regular use
        const now = Math.floor(Date.now() / 1000);
        if (now > token.exp - SESSION_MAX_AGE / 2) {
          token.exp = now + SESSION_MAX_AGE;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.name = token.name as string;
        session.user.role = token.role as string;
        session.user.apartmentId = token.apartmentId as string;
        session.user.apartmentName = token.apartmentName as string;
        if (token.guestExpiresAt) (session.user as { expiresAt?: string }).expiresAt = token.guestExpiresAt as string;
      }
      return session;
    },
  },
});
