import { randomUUID } from "crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { pushSubscriptionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getWebPush, isPushConfigured, isExpiredSubscriptionError, type PushPayload } from "../lib/push";

const router: IRouter = Router();

router.get("/push/vapid-public-key", (_req: Request, res: Response) => {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  if (!publicKey) {
    res.status(500).json({ error: "VAPID_PUBLIC_KEY is not configured" });
    return;
  }
  res.json({ publicKey });
});

router.post("/push/subscribe", async (req: Request, res: Response) => {
  const { subscription } = req.body as {
    subscription?: { endpoint: string; keys: { p256dh: string; auth: string } };
  };

  if (!subscription?.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    res.status(400).json({ error: "A valid push subscription is required" });
    return;
  }

  try {
    const existing = await db
      .select()
      .from(pushSubscriptionsTable)
      .where(eq(pushSubscriptionsTable.endpoint, subscription.endpoint))
      .limit(1);

    if (existing.length > 0) {
      res.json({ subscribed: true });
      return;
    }

    await db.insert(pushSubscriptionsTable).values({
      id: randomUUID(),
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      userAgent: req.headers["user-agent"] ?? null,
    });

    res.json({ subscribed: true });
  } catch {
    res.status(500).json({ error: "Failed to save push subscription" });
  }
});

router.post("/push/unsubscribe", async (req: Request, res: Response) => {
  const { endpoint } = req.body as { endpoint?: string };

  if (!endpoint) {
    res.status(400).json({ error: "endpoint is required" });
    return;
  }

  try {
    await db.delete(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.endpoint, endpoint));
    res.json({ unsubscribed: true });
  } catch {
    res.status(500).json({ error: "Failed to remove push subscription" });
  }
});

router.post("/push/test", async (req: Request, res: Response) => {
  const { endpoint } = req.body as { endpoint?: string };

  if (!endpoint) {
    res.status(400).json({ error: "endpoint is required" });
    return;
  }

  if (!isPushConfigured()) {
    res.status(500).json({ error: "Push notifications are not configured on the server" });
    return;
  }

  try {
    const rows = await db
      .select()
      .from(pushSubscriptionsTable)
      .where(eq(pushSubscriptionsTable.endpoint, endpoint))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: "Subscription not found — try enabling notifications again" });
      return;
    }

    const payload: PushPayload = {
      title: "Nudge notifications are working",
      body: "You'll get a nudge here when there's something worth acting on.",
      url: "/today",
    };

    const webpush = getWebPush();
    await webpush.sendNotification(
      {
        endpoint: rows[0].endpoint,
        keys: { p256dh: rows[0].p256dh, auth: rows[0].auth },
      },
      JSON.stringify(payload),
    );

    res.json({ sent: true });
  } catch (err) {
    if (isExpiredSubscriptionError(err)) {
      await db.delete(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.endpoint, endpoint));
      res.status(410).json({ error: "That subscription has expired — enable notifications again" });
      return;
    }
    res.status(502).json({ error: "Failed to send test notification" });
  }
});

export default router;
