import { handler } from "@/lib/api";
import { leaderboard, parseDate } from "@/lib/game";

export const GET = handler(async (req, { db, playerId }) => {
  return leaderboard(db, playerId, parseDate(req.nextUrl.searchParams.get("date")));
});
