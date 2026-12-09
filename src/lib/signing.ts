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

export const ADMIN_COOKIE = "lg_admin";

export function adminToken(): string {
  const expires = Date.now() + 1000 * 60 * 60 * 12;
  return sign(`admin:${expires}`);
}

export function isAdminToken(token: string | undefined): boolean {
  const v = verify(token);
  if (!v?.startsWith("admin:")) return false;
  return Number(v.slice(6)) > Date.now();
}

/** Constant-time password check against ADMIN_PASSWORD. */
export function checkAdminPassword(given: unknown): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof given !== "string") return false;
  const a = createHmac("sha256", "lg-admin").update(given).digest();
  const b = createHmac("sha256", "lg-admin").update(expected).digest();
  return timingSafeEqual(a, b);
}
