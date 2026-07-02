import { Router, type IRouter, type Request, type Response } from "express";
import type { WebhookPayload } from "dodopayments/resources/webhook-events";
import { db } from "@workspace/db";
import { sessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getDodoWebhook, isDodoConfigured } from "../lib/dodo";

const router: IRouter = Router();

// Dodo signs webhooks per the Standard Webhooks spec — verify before trusting
// anything in the body. Uses the raw request body captured by app.ts, since
// the signature is computed over the exact bytes sent, not the re-serialized
// JSON.
router.post("/webhook/dodo", async (req: Request, res: Response) => {
  if (!isDodoConfigured() || !process.env["DODO_WEBHOOK_SECRET"]) {
    res.status(500).json({ error: "Dodo Payments webhook is not configured" });
    return;
  }

  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (!rawBody) {
    res.status(400).json({ error: "Missing request body" });
    return;
  }

  let event: WebhookPayload;
  try {
    event = getDodoWebhook().verify(rawBody.toString("utf8"), {
      "webhook-id": req.header("webhook-id") ?? "",
      "webhook-signature": req.header("webhook-signature") ?? "",
      "webhook-timestamp": req.header("webhook-timestamp") ?? "",
    }) as WebhookPayload;
  } catch (err) {
    console.error("[webhook/dodo] signature verification failed:", err);
    res.status(400).json({ error: "Invalid webhook signature" });
    return;
  }

  if (event.data.payload_type !== "Payment" && event.data.payload_type !== "Subscription") {
    res.json({ received: true });
    return;
  }

  const nudgeSessionId = event.data.metadata["nudge_session_id"];
  if (!nudgeSessionId) {
    res.json({ received: true });
    return;
  }

  if (event.type === "subscription.active" || event.type === "payment.succeeded") {
    const subscriptionId =
      event.data.payload_type === "Subscription" ? event.data.subscription_id : event.data.payment_id;
    await db
      .update(sessionsTable)
      .set({ isSubscribed: true, dodoSubscriptionId: subscriptionId, updatedAt: new Date() })
      .where(eq(sessionsTable.id, nudgeSessionId));
  }

  if (event.type === "subscription.cancelled" || event.type === "subscription.expired") {
    await db
      .update(sessionsTable)
      .set({ isSubscribed: false, updatedAt: new Date() })
      .where(eq(sessionsTable.id, nudgeSessionId));
  }

  res.json({ received: true });
});

export default router;
