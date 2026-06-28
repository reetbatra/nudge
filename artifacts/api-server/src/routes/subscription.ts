import { Router, type IRouter, type Request, type Response } from "express";
import DodoPayments from "dodopayments";
import { db } from "@workspace/db";
import { sessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getOrCreateSession } from "./session";

const router: IRouter = Router();

function getDodoClient() {
  const apiKey = process.env["DODO_API_KEY"];
  if (!apiKey) throw new Error("DODO_API_KEY is not set");
  return new DodoPayments({ bearerToken: apiKey });
}

// Create a checkout session and return the URL to open the overlay
router.post("/subscription/checkout", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const productId = process.env["DODO_PRODUCT_ID"];
    if (!productId) {
      res.status(500).json({ error: "DODO_PRODUCT_ID is not configured" });
      return;
    }

    const client = getDodoClient();
    const origin = req.headers.origin || "https://nudge.reetbatra.com";

    const checkout = await client.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      metadata: { nudge_session_id: session.id },
      return_url: `${origin}/`,
    });

    res.json({ checkoutUrl: checkout.checkout_url });
  } catch (err) {
    console.error("[subscription/checkout] failed:", err);
    res.status(500).json({ error: "Failed to create checkout session" });
  }
});

// Webhook from DodoPayments — activate subscription on payment
router.post("/webhook/dodo", async (req: Request, res: Response) => {
  try {
    const event = req.body as {
      event_type?: string;
      data?: {
        metadata?: Record<string, string>;
        subscription_id?: string;
        payment_id?: string;
      };
    };

    const eventType = event.event_type;
    const metadata = event.data?.metadata ?? {};
    const nudgeSessionId = metadata["nudge_session_id"];

    if (!nudgeSessionId) {
      res.json({ received: true });
      return;
    }

    if (eventType === "subscription.active" || eventType === "payment.succeeded") {
      const subscriptionId = event.data?.subscription_id || event.data?.payment_id || "unknown";
      await db
        .update(sessionsTable)
        .set({ isSubscribed: true, dodoSubscriptionId: subscriptionId, updatedAt: new Date() })
        .where(eq(sessionsTable.id, nudgeSessionId));
    }

    if (eventType === "subscription.cancelled" || eventType === "subscription.expired") {
      await db
        .update(sessionsTable)
        .set({ isSubscribed: false, updatedAt: new Date() })
        .where(eq(sessionsTable.id, nudgeSessionId));
    }

    res.json({ received: true });
  } catch (err) {
    console.error("[webhook/dodo] failed:", err);
    res.status(500).json({ error: "Webhook processing failed" });
  }
});

export default router;
