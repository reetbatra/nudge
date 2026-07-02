import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { jobsTable, pushSubscriptionsTable } from "@workspace/db/schema";
import { and, eq, lte, ne, or, isNull } from "drizzle-orm";
import { getWebPush, isPushConfigured, isExpiredSubscriptionError, type PushPayload } from "../lib/push";

const router: IRouter = Router();

// Vercel Cron adds `Authorization: Bearer $CRON_SECRET` automatically when
// CRON_SECRET is set — this keeps the endpoint from being triggerable by
// anyone who finds the URL, without needing the browser unlock cookie.
function isAuthorizedCronRequest(req: Request): boolean {
  const secret = process.env["CRON_SECRET"];
  if (!secret) return false;
  return req.headers["authorization"] === `Bearer ${secret}`;
}

function buildPayload(params: {
  todayJob: typeof jobsTable.$inferSelect | undefined;
  followUps: (typeof jobsTable.$inferSelect)[];
}): PushPayload {
  const { todayJob, followUps } = params;

  if (todayJob) {
    const followUpNote = followUps.length > 0 ? ` +${followUps.length} follow-up${followUps.length > 1 ? "s" : ""} due` : "";
    return {
      title: `Today: ${todayJob.role} at ${todayJob.company}`,
      body: `One nudge, that's all — open the kit and send it.${followUpNote}`,
      url: `/kit/${todayJob.id}`,
    };
  }

  return {
    title: `${followUps.length} follow-up${followUps.length > 1 ? "s" : ""} waiting`,
    body: "Nothing new today, but a few opportunities need a follow-up.",
    url: "/board",
  };
}

router.get("/cron/daily-nudge", async (req: Request, res: Response) => {
  if (!isAuthorizedCronRequest(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!isPushConfigured()) {
    res.status(500).json({ error: "VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY not configured" });
    return;
  }

  try {
    const subscriptions = await db.select().from(pushSubscriptionsTable);

    if (subscriptions.length === 0) {
      res.json({ sent: false, reason: "No push subscriptions registered" });
      return;
    }

    // Single-user tool: NUDGE_SESSION_ID pins the scope to one browser
    // session if set, otherwise every non-demo job is assumed to be ours.
    const ownerSessionId = process.env["NUDGE_SESSION_ID"];
    const scopeFilter = ownerSessionId
      ? eq(jobsTable.sessionId, ownerSessionId)
      : eq(jobsTable.isDemo, false);
    const now = new Date();
    const notSnoozed = or(isNull(jobsTable.snoozedUntil), lte(jobsTable.snoozedUntil, now));

    const openJobs = await db
      .select()
      .from(jobsTable)
      .where(and(scopeFilter, eq(jobsTable.isArchived, false), eq(jobsTable.status, "new"), notSnoozed))
      .orderBy(jobsTable.createdAt);

    const followUps = await db
      .select()
      .from(jobsTable)
      .where(
        and(
          scopeFilter,
          eq(jobsTable.isArchived, false),
          lte(jobsTable.followUpDate, now),
          ne(jobsTable.status, "new"),
          ne(jobsTable.status, "done"),
          ne(jobsTable.status, "passed"),
          notSnoozed,
        ),
      );

    if (openJobs.length === 0 && followUps.length === 0) {
      res.json({ sent: false, reason: "Nothing to nudge about today" });
      return;
    }

    const prioritized = [...openJobs].sort((a, b) => {
      const aFriend = a.sentBy ? 1 : 0;
      const bFriend = b.sentBy ? 1 : 0;
      if (aFriend !== bFriend) return bFriend - aFriend;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
    const todayJob = prioritized[0];

    const appUrl = (process.env["NUDGE_APP_URL"] || "https://nudge.reetbatra.com").replace(/\/$/, "");
    const payload = buildPayload({ todayJob, followUps });
    const body = JSON.stringify({ ...payload, url: `${appUrl}${payload.url}` });

    const webpush = getWebPush();
    let delivered = 0;
    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          body,
        );
        delivered++;
      } catch (err) {
        if (isExpiredSubscriptionError(err)) {
          await db.delete(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.id, sub.id));
        }
      }
    }

    res.json({
      sent: delivered > 0,
      delivered,
      totalSubscriptions: subscriptions.length,
      todayJobId: todayJob?.id ?? null,
      followUpCount: followUps.length,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to send daily nudge" });
  }
});

export default router;
