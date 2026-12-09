import { handler, readJson } from "@/lib/api";
import { parseDate, startAttempt } from "@/lib/game";

export const POST = handler(async (req, { db, playerId }) => {
  const body = await readJson<{ date?: string }>(req);
  const attempt = await startAttempt(db, playerId, parseDate(body.date));
  return { attempt, serverNow: new Date().toISOString() };
});
