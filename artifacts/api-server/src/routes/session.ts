import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { sessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router: IRouter = Router();
export const SHARED_SESSION_ID = "nudge-shared-workspace-001";

async function getOrCreateSession(_req: Request, _res: Response) {
  const existing = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, SHARED_SESSION_ID))
    .limit(1);

  if (existing.length > 0) return existing[0];

  // Every visitor intentionally works in this one shared workspace. There is
  // no cookie-scoped data partition, so updates are immediately visible on
  // every device using Nudge.
  const [session] = await db
    .insert(sessionsTable)
    .values({ id: SHARED_SESSION_ID })
    .returning();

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
