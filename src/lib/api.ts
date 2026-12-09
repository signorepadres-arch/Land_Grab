import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, type Db } from "./db";
import { GameError } from "./game";
import { ADMIN_COOKIE, isAdminToken, PLAYER_COOKIE, playerFromCookie, sign } from "./signing";

const TWO_YEARS = 60 * 60 * 24 * 730;

export interface Ctx {
  db: Db;
  playerId: string;
  isAdmin: boolean;
}

/** Wraps a route handler with player identity, JSON errors and no-store caching. */
export function handler(fn: (req: NextRequest, ctx: Ctx) => Promise<unknown>) {
  return async (req: NextRequest) => {
    let player = { id: "", isNew: false };
    let res: NextResponse;
    try {
      player = playerFromCookie(req.cookies.get(PLAYER_COOKIE)?.value);
      const db = await getDb();
      const isAdmin = isAdminToken(req.cookies.get(ADMIN_COOKIE)?.value);
      const body = await fn(req, { db, playerId: player.id, isAdmin });
      res = body instanceof NextResponse ? body : NextResponse.json(body);
    } catch (e) {
      if (e instanceof GameError) {
        res = NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
      } else {
        console.error(e);
        res = NextResponse.json({ error: "Something went wrong on our end. Please try again.", code: "server_error" }, { status: 500 });
      }
    }
    res.headers.set("Cache-Control", "no-store");
    if (player.isNew && player.id) {
      res.cookies.set(PLAYER_COOKIE, sign(player.id), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: TWO_YEARS,
      });
    }
    return res;
  };
}

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  const text = await req.text();
  if (text.length > 100_000) throw new GameError("Request too large.", 413);
  try {
    return (text ? JSON.parse(text) : {}) as T;
  } catch {
    throw new GameError("Invalid JSON.");
  }
}

export function requireAdmin(ctx: Ctx) {
  if (!ctx.isAdmin) throw new GameError("Admin login required.", 401, "unauthorized");
}
