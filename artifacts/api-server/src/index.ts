import app from "./app";
import { logger } from "./lib/logger";
import { seedDemoData } from "./seed-demo";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function startFollowUpScheduler() {
  if (!process.env["RESEND_API_KEY"]) {
    logger.info("Resend not configured. Follow-up emails disabled.");
    return;
  }

  const HOUR = 1000 * 60 * 60;
  setInterval(async () => {
    try {
      const { db } = await import("@workspace/db");
      const { jobsTable, sessionsTable } = await import("@workspace/db/schema");
      const { eq, and, isNull, lte } = await import("drizzle-orm");
      const { Resend } = await import("resend");

      const resend = new Resend(process.env["RESEND_API_KEY"]!);
      const now = new Date();

      const dueJobs = await db
        .select()
        .from(jobsTable)
        .where(
          and(
            lte(jobsTable.followUpDate, now),
            isNull(jobsTable.emailSentAt),
            eq(jobsTable.isDemo, false)
          )
        )
        .limit(50);

      for (const job of dueJobs) {
        const [session] = await db
          .select()
          .from(sessionsTable)
          .where(eq(sessionsTable.id, job.sessionId))
          .limit(1);

        if (!session?.userEmail || !job.followUpEmail) continue;

        try {
          await resend.emails.send({
            from: "Nudge <followup@nudge.dev>",
            to: session.userEmail,
            subject: `Follow-up: ${job.role} at ${job.company}`,
            html: `<div style="font-family:Georgia,serif;max-width:480px;margin:0 auto;padding:32px;background:#F7F5F1;border-radius:8px;">
  <h2 style="color:#D14B0A;font-size:20px;margin:0 0 16px;">Time to follow up</h2>
  <p style="color:#333;font-size:15px;line-height:1.6;margin:0 0 16px;">
    You applied to <strong>${job.role}</strong> at <strong>${job.company}</strong> 7 days ago.
  </p>
  <p style="color:#333;font-size:15px;line-height:1.6;margin:0 0 24px;">Here's a pre-written message you can send:</p>
  <div style="background:#fff;border-left:3px solid #D14B0A;padding:16px 20px;border-radius:4px;font-size:14px;line-height:1.6;color:#444;">
    ${job.followUpEmail.replace(/\n/g, "<br>")}
  </div>
  <p style="color:#888;font-size:13px;margin-top:24px;">
    Sent by <a href="${process.env["NUDGE_APP_URL"] || "#"}" style="color:#D14B0A;text-decoration:none;">Nudge</a> . Job opportunities, activated.
  </p>
</div>`,
          });

          await db
            .update(jobsTable)
            .set({ emailSentAt: new Date() })
            .where(eq(jobsTable.id, job.id));

          logger.info(
            { jobId: job.id, email: session.userEmail },
            "Follow-up email sent"
          );
        } catch (err) {
          logger.warn({ err, jobId: job.id }, "Failed to send follow-up email");
        }
      }
    } catch (err) {
      logger.warn({ err }, "Follow-up scheduler error");
    }
  }, HOUR);

  logger.info("Follow-up email scheduler started (hourly)");
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  seedDemoData().catch((e) => logger.warn({ err: e }, "Demo seed warning"));
  startFollowUpScheduler();
});
