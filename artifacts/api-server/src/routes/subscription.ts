import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { sessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getOrCreateSession } from "./session";

const router: IRouter = Router();

router.post("/subscription", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const { subscriptionId } = req.body as { subscriptionId: string };

    if (!subscriptionId) {
      res.status(400).json({ error: "subscriptionId is required" });
      return;
    }

    const [updated] = await db
      .update(sessionsTable)
      .set({ isSubscribed: true, dodoSubscriptionId: subscriptionId, updatedAt: new Date() })
      .where(eq(sessionsTable.id, session.id))
      .returning();

    res.json({
      sessionId: updated.id,
      kitCount: updated.kitCount,
      isSubscribed: updated.isSubscribed,
      dodoSubscriptionId: updated.dodoSubscriptionId,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to activate subscription" });
  }
});

export default router;
