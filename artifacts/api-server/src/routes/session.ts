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
    .values({ id: sessionId })
    .returning();

  res.cookie("nudge_session", sessionId, {
    httpOnly: true,
    sameSite: "none",
    secure: true,
    maxAge: 1000 * 60 * 60 * 24 * 365 * 5,
  });

  return session;
}

// Read-only and side-effect-free on purpose. GET /session is called from
// several components (Header, Today, etc.) and refetched on window focus —
// if it also wrote lastSeenAt, whichever caller happened to land first would
// silently consume the gap before the others (or the user) ever saw it.
// /session/acknowledge-visit is the one place that advances lastSeenAt.
router.get("/session", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    const daysSinceLastVisit = session.lastSeenAt
      ? Math.floor((Date.now() - new Date(session.lastSeenAt).getTime()) / (1000 * 60 * 60 * 24))
      : null;

    res.json({
      sessionId: session.id,
      userEmail: session.userEmail,
      momentumPoints: session.momentumPoints,
      daysSinceLastVisit,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get session" });
  }
});

// Called exactly once per app load (see App.tsx) after the gap has had a
// chance to render, so the "welcome back" acknowledgment isn't erased by its
// own read.
router.post("/session/acknowledge-visit", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const now = new Date();

    await db
      .update(sessionsTable)
      .set({ lastSeenAt: now, updatedAt: now })
      .where(eq(sessionsTable.id, session.id));

    res.json({ acknowledged: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to acknowledge visit" });
  }
});

export { getOrCreateSession };
export default router;
