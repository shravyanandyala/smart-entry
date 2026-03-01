/**
 * Short-lived token for polling visit status. TTL = time before pending visit expires + buffer.
 * Only the client that received the token when creating the visit can poll.
 */
import { createHmac, timingSafeEqual } from "crypto";
import { VISIT_STATUS_TOKEN_TTL_MS } from "./visit-constants";

const SECRET = process.env.NEXTAUTH_SECRET;

function b64urlEncode(buf: Buffer): string {
  return buf.toString("base64url");
}

function b64urlDecode(str: string): Buffer | null {
  try {
    return Buffer.from(str, "base64url");
  } catch {
    return null;
  }
}

/** Create a token for the given visitId; valid for (visit pending duration + buffer). Returns null if NEXTAUTH_SECRET is not set. */
export function createVisitStatusToken(visitId: string): string | null {
  if (!SECRET) return null;
  const exp = Date.now() + VISIT_STATUS_TOKEN_TTL_MS;
  const payload = JSON.stringify({ visitId, exp });
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const sig = createHmac("sha256", SECRET).update(payloadB64).digest();
  return `${payloadB64}.${b64urlEncode(sig)}`;
}

/**
 * Verify token for the given visitId. Returns true only if signature is valid,
 * visitId matches, and token has not expired.
 */
export function verifyVisitStatusToken(visitId: string, token: string | null): boolean {
  if (!SECRET || !token || typeof token !== "string") return false;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  const expectedSig = createHmac("sha256", SECRET).update(payloadB64).digest();
  const sig = b64urlDecode(sigB64);
  if (!sig || sig.length !== expectedSig.length || !timingSafeEqual(sig, expectedSig)) return false;
  const payloadBuf = b64urlDecode(payloadB64);
  if (!payloadBuf) return false;
  let payload: { visitId?: string; exp?: number };
  try {
    payload = JSON.parse(payloadBuf.toString("utf8"));
  } catch {
    return false;
  }
  if (payload.visitId !== visitId || typeof payload.exp !== "number") return false;
  if (payload.exp <= Date.now()) return false; // expired
  return true;
}
