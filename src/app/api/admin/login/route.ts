import { NextResponse } from "next/server";
import { handler, readJson } from "@/lib/api";
import { GameError } from "@/lib/game";
import { ADMIN_COOKIE, adminToken, checkAdminPassword } from "@/lib/signing";

export const POST = handler(async (req) => {
  const body = await readJson<{ password?: string }>(req);
  if (!process.env.ADMIN_PASSWORD) throw new GameError("Set ADMIN_PASSWORD in Vercel first.", 503, "not_configured");
  // Slow down guessing.
  await new Promise((r) => setTimeout(r, 400));
  if (!checkAdminPassword(body.password)) throw new GameError("Wrong password.", 401, "unauthorized");
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, adminToken(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 12 });
  return res;
});
