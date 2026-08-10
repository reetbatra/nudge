import { Router, type IRouter, type Request, type Response } from "express";
import { randomUUID } from "crypto";
import { db } from "@workspace/db";
import { jobsTable, sessionsTable } from "@workspace/db/schema";
import { and, eq, sql, isNull, isNotNull, lte, or } from "drizzle-orm";
import { getOrCreateSession } from "./session";
import { prioritizeJobs } from "../lib/jobPriority";

const router: IRouter = Router();

const DEMO_SESSION_ID = "demo-session-nudge-001";

const JOB_TRACKS = ["devrel", "fde", "product", "other"] as const;
type JobTrack = (typeof JOB_TRACKS)[number];

function normalizeTrack(value: unknown): JobTrack {
  return (JOB_TRACKS as readonly string[]).includes(value as string) ? (value as JobTrack) : "other";
}

const JOB_STATUSES = ["new", "in_progress", "applied", "rejected", "passed"] as const;
type JobStatusValue = (typeof JOB_STATUSES)[number];

function normalizeStatus(value: unknown): JobStatusValue | null {
  return (JOB_STATUSES as readonly string[]).includes(value as string) ? (value as JobStatusValue) : null;
}

function parseJobUrl(value: unknown): string | null | "invalid" {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "invalid";
  } catch {
    return "invalid";
  }
}

// Statuses that represent "you applied" — appliedAt gets stamped on entry
// (if not already set) and cleared on exit, whichever of these two it is.
const APPLIED_STATUSES = new Set<JobStatusValue>(["applied", "rejected"]);

// Momentum points: cumulative only, never reset or deducted. Streaks punish
// gaps and create a shame spiral for ADHD users — a number that only ever
// goes up keeps the reward loop purely positive.
const MOMENTUM_POINTS = {
  added: 1,
  referralDone: 2,
  resumeDone: 2,
  applied: 5,
} as const;

async function awardPoints(sessionId: string, points: number): Promise<void> {
  if (points <= 0) return;
  await db
    .update(sessionsTable)
    .set({ momentumPoints: sql`${sessionsTable.momentumPoints} + ${points}`, updatedAt: new Date() })
    .where(eq(sessionsTable.id, sessionId));
}

function jobRow(job: typeof jobsTable.$inferSelect) {
  return {
    id: job.id,
    createdAt: job.createdAt,
    rawInput: job.rawInput,
    sentBy: job.sentBy,
    senderContext: job.senderContext,
    company: job.company,
    role: job.role,
    jobUrl: job.jobUrl,
    contactPerson: job.contactPerson,
    referralDone: job.referralDone,
    referralNote: job.referralNote,
    resumeDone: job.resumeDone,
    appliedAt: job.appliedAt,
    followUpDate: job.followUpDate,
    status: job.status,
    isArchived: job.isArchived,
    archiveReason: job.archiveReason,
    archiveNote: job.archiveNote,
    isDemo: job.isDemo,
    jobTrack: job.jobTrack,
    snoozedUntil: job.snoozedUntil,
  };
}

router.post("/jobs/quick-create", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const { company, role, jobUrl, status, contactPerson, sentBy, jobTrack } = req.body as {
      company: string;
      role: string;
      jobUrl?: string | null;
      status?: string;
      contactPerson?: string | null;
      sentBy?: string | null;
      jobTrack?: string;
    };

    const normalizedCompany = company?.trim() || "";
    const normalizedRole = role?.trim() || "";
    const normalizedJobUrl = parseJobUrl(jobUrl);

    if (normalizedJobUrl === "invalid") {
      res.status(400).json({ error: "Enter a valid http(s) job link" });
      return;
    }

    if (!normalizedJobUrl && (!normalizedCompany || !normalizedRole)) {
      res.status(400).json({ error: "Add a job link, or both company and role" });
      return;
    }

    const followUpDate = new Date();
    followUpDate.setDate(followUpDate.getDate() + 7);

    const normalizedStatus = normalizeStatus(status) ?? "new";

    const [job] = await db
      .insert(jobsTable)
      .values({
        id: randomUUID(),
        sessionId: session.id,
        company: normalizedCompany || "Company to confirm",
        role: normalizedRole || "Role to confirm",
        jobUrl: normalizedJobUrl,
        contactPerson: contactPerson?.trim() || null,
        sentBy: sentBy?.trim() || null,
        followUpDate,
        status: normalizedStatus,
        appliedAt: normalizedStatus === "applied" ? new Date() : null,
        isDemo: false,
        jobTrack: normalizeTrack(jobTrack),
      })
      .returning();

    await awardPoints(session.id, MOMENTUM_POINTS.added);

    res.json(jobRow(job));
  } catch {
    res.status(500).json({ error: "Failed to create job" });
  }
});

router.get("/jobs/stats", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    let rows = await db
      .select({ status: jobsTable.status, count: sql<number>`count(*)::int` })
      .from(jobsTable)
      .where(and(eq(jobsTable.sessionId, session.id), eq(jobsTable.isArchived, false)))
      .groupBy(jobsTable.status);

    const total = rows.reduce((acc, r) => acc + r.count, 0);
    let scopeSessionId = session.id;

    if (total === 0) {
      rows = await db
        .select({ status: jobsTable.status, count: sql<number>`count(*)::int` })
        .from(jobsTable)
        .where(and(eq(jobsTable.sessionId, DEMO_SESSION_ID), eq(jobsTable.isArchived, false)))
        .groupBy(jobsTable.status);
      scopeSessionId = DEMO_SESSION_ID;
    }

    // "passed" is excluded here on purpose: passed jobs are archived
    // (isArchived: true), and this query filters isArchived: false, so a
    // "passed" counter would always read 0 — not worth exposing.
    const stats: Record<string, number> = { new: 0, in_progress: 0, applied: 0, rejected: 0 };
    let finalTotal = 0;

    for (const row of rows) {
      if (row.status in stats) {
        stats[row.status] = row.count;
        finalTotal += row.count;
      }
    }

    const applicationsThisMonth = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobsTable)
      .where(
        and(
          eq(jobsTable.sessionId, scopeSessionId),
          isNotNull(jobsTable.appliedAt),
          sql`${jobsTable.appliedAt} >= ${startOfMonth}`,
        ),
      )
      .then((r) => r[0]?.count ?? 0);

    res.json({ ...stats, total: finalTotal, applicationsThisMonth });
  } catch {
    res.status(500).json({ error: "Failed to get board stats" });
  }
});

router.get("/jobs", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    const jobs = await db
      .select()
      .from(jobsTable)
      .where(and(eq(jobsTable.sessionId, session.id), eq(jobsTable.isArchived, false)))
      .orderBy(jobsTable.createdAt);

    if (jobs.length === 0) {
      const demoJobs = await db
        .select()
        .from(jobsTable)
        .where(and(eq(jobsTable.sessionId, DEMO_SESSION_ID), eq(jobsTable.isArchived, false)))
        .orderBy(jobsTable.createdAt);

      if (demoJobs.length === 0) {
        res.json([]);
        return;
      }

      const now = new Date();
      const cloned = await db
        .insert(jobsTable)
        .values(
          demoJobs.map((j: typeof demoJobs[number], i: number) => ({
            id: randomUUID(),
            sessionId: session.id,
            rawInput: j.rawInput,
            sentBy: j.sentBy,
            senderContext: j.senderContext,
            company: j.company,
            role: j.role,
            jobUrl: j.jobUrl,
            contactPerson: j.contactPerson,
            referralDone: j.referralDone,
            referralNote: j.referralNote,
            resumeDone: j.resumeDone,
            appliedAt: j.appliedAt,
            followUpDate: j.followUpDate,
            status: j.status,
            isDemo: true,
            jobTrack: j.jobTrack,
            createdAt: new Date(now.getTime() - (demoJobs.length - i) * 3600000),
          }))
        )
        .returning();

      res.json(cloned.map(jobRow));
      return;
    }

    res.json(jobs.map(jobRow));
  } catch {
    res.status(500).json({ error: "Failed to list jobs" });
  }
});

router.get("/jobs/todays-nudge", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    const rows = await db
      .select()
      .from(jobsTable)
      .where(
        and(
          eq(jobsTable.sessionId, session.id),
          eq(jobsTable.isArchived, false),
          isNull(jobsTable.appliedAt),
          or(isNull(jobsTable.snoozedUntil), lte(jobsTable.snoozedUntil, new Date())),
        ),
      )
      .orderBy(jobsTable.createdAt);

    if (rows.length === 0) {
      res.status(404).json({ error: "No jobs need action today. Great work!" });
      return;
    }

    res.json(jobRow(prioritizeJobs(rows)[0]));
  } catch {
    res.status(500).json({ error: "Failed to get today's nudge" });
  }
});

// "Not today" — defers today's featured job without forcing a decision on
// its fate (no status change, no guilt). It just stops surfacing as Today's
// nudge / in the daily push until tomorrow.
router.post("/jobs/:id/snooze", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const id = String(req.params["id"]);

    const existing = await db
      .select()
      .from(jobsTable)
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    const snoozedUntil = new Date();
    snoozedUntil.setDate(snoozedUntil.getDate() + 1);
    snoozedUntil.setHours(0, 0, 0, 0);

    const [updated] = await db
      .update(jobsTable)
      .set({ snoozedUntil })
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .returning();

    res.json(jobRow(updated));
  } catch {
    res.status(500).json({ error: "Failed to snooze job" });
  }
});

router.post("/jobs/:id/pass", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const id = String(req.params["id"]);
    const { sentBy, message } = req.body as { sentBy?: string; message?: string };

    const existing = await db
      .select()
      .from(jobsTable)
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    const friendName = sentBy || existing[0].sentBy;
    const declineText =
      message ||
      (friendName
        ? `Hey ${friendName}, thanks so much for sending this my way! I took a close look and while it's a solid opportunity, it's not quite the right fit for what I'm targeting right now. Really appreciate you keeping me in mind — means a lot!`
        : "Passed — not quite the right fit for what I'm targeting right now.");

    const [updated] = await db
      .update(jobsTable)
      .set({
        isArchived: true,
        status: "passed",
        archiveReason: "not_a_fit",
        archiveNote: declineText,
      })
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .returning();

    res.json(jobRow(updated));
  } catch {
    res.status(500).json({ error: "Failed to pass on job" });
  }
});

// Bulk-archive every active job so the board goes back to a blank slate for
// a new search. Nothing is deleted — jobs stay in the DB with isArchived,
// and momentum points (cumulative-only) carry over untouched.
router.post("/jobs/archive-search", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    const archived = await db
      .update(jobsTable)
      .set({ isArchived: true, archiveReason: "search_archived" })
      .where(and(eq(jobsTable.sessionId, session.id), eq(jobsTable.isArchived, false)))
      .returning({ id: jobsTable.id });

    res.json({ archivedCount: archived.length });
  } catch {
    res.status(500).json({ error: "Failed to archive search" });
  }
});

router.get("/jobs/:id", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const id = String(req.params["id"]);

    let rows = await db
      .select()
      .from(jobsTable)
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .limit(1);

    if (rows.length === 0) {
      rows = await db
        .select()
        .from(jobsTable)
        .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, DEMO_SESSION_ID)))
        .limit(1);
    }

    if (rows.length === 0) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    res.json(jobRow(rows[0]));
  } catch {
    res.status(500).json({ error: "Failed to get job" });
  }
});

router.patch("/jobs/:id", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const id = String(req.params["id"]);
    const { status, company, role, jobUrl, contactPerson, referralDone, referralNote, resumeDone, applied } =
      req.body as {
        status?: string;
        company?: string;
        role?: string;
        jobUrl?: string | null;
        contactPerson?: string | null;
        referralDone?: boolean;
        referralNote?: string | null;
        resumeDone?: boolean;
        applied?: boolean;
      };

    const existing = await db
      .select()
      .from(jobsTable)
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ error: "Job not found" });
      return;
    }
    const current = existing[0];

    const updates: Partial<typeof jobsTable.$inferInsert> = {};
    if (company) updates.company = company;
    if (role) updates.role = role;
    if (jobUrl !== undefined) updates.jobUrl = jobUrl;
    if (contactPerson !== undefined) updates.contactPerson = contactPerson;
    if (referralNote !== undefined) updates.referralNote = referralNote;

    let points = 0;

    if (referralDone !== undefined && referralDone !== current.referralDone) {
      updates.referralDone = referralDone;
      if (referralDone) points += MOMENTUM_POINTS.referralDone;
    }
    if (resumeDone !== undefined && resumeDone !== current.resumeDone) {
      updates.resumeDone = resumeDone;
      if (resumeDone) points += MOMENTUM_POINTS.resumeDone;
    }
    if (applied !== undefined) {
      const wasApplied = current.appliedAt !== null;
      if (applied && !wasApplied) {
        updates.appliedAt = new Date();
        points += MOMENTUM_POINTS.applied;
      } else if (!applied && wasApplied) {
        updates.appliedAt = null;
      }
    }

    const explicitStatus = normalizeStatus(status);
    if (explicitStatus) {
      updates.status = explicitStatus;
      // Drag-and-drop sends status alone (no `applied` flag) — keep appliedAt
      // in sync with which column the card lands in, same rule the checkbox
      // path uses. Skip if `applied` was also passed, so a caller sending
      // both doesn't get double-counted momentum points.
      if (applied === undefined) {
        const shouldHaveAppliedAt = APPLIED_STATUSES.has(explicitStatus);
        const wasApplied = current.appliedAt !== null;
        if (shouldHaveAppliedAt && !wasApplied) {
          updates.appliedAt = new Date();
          points += MOMENTUM_POINTS.applied;
        } else if (!shouldHaveAppliedAt && wasApplied) {
          updates.appliedAt = null;
        }
      }
    } else if (current.status !== "passed") {
      const finalReferralDone = updates.referralDone ?? current.referralDone;
      const finalResumeDone = updates.resumeDone ?? current.resumeDone;
      const finalAppliedAt = "appliedAt" in updates ? updates.appliedAt : current.appliedAt;
      updates.status = finalAppliedAt ? "applied" : finalReferralDone || finalResumeDone ? "in_progress" : "new";
    }

    const [updated] = await db
      .update(jobsTable)
      .set(updates)
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .returning();

    await awardPoints(session.id, points);

    res.json(jobRow(updated));
  } catch {
    res.status(500).json({ error: "Failed to update job" });
  }
});

export default router;
