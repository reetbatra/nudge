import { Router, type IRouter, type Request, type Response } from "express";
import { randomUUID } from "crypto";
import { db } from "@workspace/db";
import { sessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

async function getOrCreateSession(req: Request, res: Response) {
  let sessionId = req.cookies?.["nudge_session"] as string | undefined;

  if (sessionId) {
    const existing = await db
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.id, sessionId))
      .limit(1);
    if (existing.length > 0) {
      return existing[0];
    }
  }

  sessionId = randomUUID();

  const [session] = await db
    .insert(sessionsTable)
    .values({ id: sessionId, kitCount: 0, isSubscribed: false })
    .returning();

  res.cookie("nudge_session", sessionId, {
    httpOnly: true,
    sameSite: "none",
    secure: true,
    maxAge: 1000 * 60 * 60 * 24 * 365 * 5,
  });

  return session;
}

router.get("/session", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    res.json({
      sessionId: session.id,
      kitCount: session.kitCount,
      isSubscribed: session.isSubscribed,
      trialEndAt: session.trialEndAt,
      dodoSubscriptionId: session.dodoSubscriptionId,
    });
  } catch (err) {
    console.error("[session] getOrCreateSession failed:", err);
    res.status(500).json({ error: "Failed to get session" });
  }
});

export { getOrCreateSession };
export default router;
