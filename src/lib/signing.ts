import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production" && !process.env.LG_ALLOW_PGLITE) {
    throw new Error("SESSION_SECRET must be set (32+ characters).");
  }
  return "dev-only-secret-do-not-use-in-production-000000";
}

export function sign(value: string): string {
  const mac = createHmac("sha256", secret()).update(value).digest("base64url");
  return `${value}.${mac}`;
}

export function verify(signed: string | undefined | null): string | null {
  if (!signed) return null;
  const i = signed.lastIndexOf(".");
  if (i < 1) return null;
  const value = signed.slice(0, i);
  const expected = Buffer.from(sign(value));
  const given = Buffer.from(signed);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return value;
}

export const PLAYER_COOKIE = "lg_pid";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

/** Returns the verified player id from the cookie, or a fresh one to set. */
export function playerFromCookie(cookieValue: string | undefined): { id: string; isNew: boolean } {
  const v = verify(cookieValue);
  if (v && isUuid(v)) return { id: v, isNew: false };
  return { id: randomUUID(), isNew: true };
}
