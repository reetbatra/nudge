import { Router, type IRouter, type Request, type Response } from "express";
import { getDodoClient, isDodoConfigured } from "../lib/dodo";
import { getOrCreateSession } from "./session";

const router: IRouter = Router();

// Create a Dodo Payments checkout session and return the URL to redirect to.
// Ungated feature — this doesn't block any part of the app, it's just a real
// working "Upgrade" flow.
router.post("/subscription/checkout", async (req: Request, res: Response) => {
  if (!isDodoConfigured()) {
    res.status(500).json({ error: "Dodo Payments is not configured" });
    return;
  }

  try {
    const session = await getOrCreateSession(req, res);
    const productId = process.env["DODO_PRODUCT_ID"] as string;
    const origin = req.headers.origin || process.env["NUDGE_APP_URL"] || "https://nudge.reetbatra.com";

    const client = getDodoClient();
    const checkout = await client.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      metadata: { nudge_session_id: session.id },
      return_url: `${origin}/`,
    });

    if (!checkout.checkout_url) {
      res.status(502).json({ error: "Dodo Payments did not return a checkout URL" });
      return;
    }

    res.json({ checkoutUrl: checkout.checkout_url });
  } catch (err) {
    console.error("[subscription/checkout] failed:", err);
    res.status(500).json({ error: "Failed to create checkout session" });
  }
});

export default router;
