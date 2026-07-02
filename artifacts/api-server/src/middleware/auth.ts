import { timingSafeEqual } from "crypto";
import type { NextFunction, Request, Response } from "express";

export const ACCESS_COOKIE_NAME = "nudge_unlock";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

// Single-user access gate: without NUDGE_ACCESS_KEY set, the deployed URL is
// an open faucet for AI-generation calls. Comparing the raw key against a
// cookie is enough here — this isn't multi-tenant auth, just a lock on the
// front door.
export function requireAccessKey(req: Request, res: Response, next: NextFunction) {
  const accessKey = process.env["NUDGE_ACCESS_KEY"];
  if (!accessKey) {
    next();
    return;
  }

  const provided = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
  if (provided && safeEqual(provided, accessKey)) {
    next();
    return;
  }

  res.status(401).json({ error: "Locked. Enter the access key to continue." });
}
