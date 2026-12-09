import { handler, readJson, requireAdmin } from "@/lib/api";
import { acceptAnswer, dismissMiss, GameError, missReport } from "@/lib/game";

export const GET = handler(async (_req, ctx) => {
  requireAdmin(ctx);
  return { misses: await missReport(ctx.db) };
});

export const POST = handler(async (req, ctx) => {
  requireAdmin(ctx);
  const body = await readJson<{ action?: string; promptId?: string; text?: string; norm?: string; aliasOf?: string | null }>(req);
  if (typeof body.promptId !== "string") throw new GameError("Missing prompt.");
  if (body.action === "accept") {
    if (typeof body.text !== "string") throw new GameError("Missing answer.");
    await acceptAnswer(ctx.db, body.promptId, body.text, typeof body.aliasOf === "string" ? body.aliasOf : null);
  } else if (body.action === "dismiss") {
    if (typeof body.norm !== "string") throw new GameError("Missing answer.");
    await dismissMiss(ctx.db, body.promptId, body.norm);
  } else throw new GameError("Unknown action.");
  return { ok: true };
});
