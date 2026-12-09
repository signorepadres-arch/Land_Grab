import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getBoard } from "@/lib/game";

// Lightweight check, hit daily by a Vercel cron just after midnight Eastern.
// It also builds the day's map so the first player doesn't wait for it, and
// keeps a free Supabase project from pausing during quiet periods.
export async function GET() {
  try {
    const db = await getDb();
    await getBoard(db);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
