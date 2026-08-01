import { Router, type IRouter, type Request, type Response } from "express";
import { randomUUID } from "crypto";
import OpenAI from "openai";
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

function getAIClient(): { client: OpenAI; model: string } {
  const bynaraKey = process.env["BYNARA_API_KEY"];
  const anthropicKey = process.env["ANTHROPIC_API_KEY"];
  const openaiKey = process.env["OPENAI_API_KEY"];

  if (bynaraKey) {
    return {
      client: new OpenAI({
        apiKey: bynaraKey,
        baseURL: "https://router.bynara.id/v1",
      }),
      model: "mimo-v2.5-free",
    };
  }
  if (anthropicKey) {
    return {
      client: new OpenAI({
        apiKey: anthropicKey,
        baseURL: "https://api.anthropic.com/v1",
        defaultHeaders: { "anthropic-version": "2023-06-01" },
      }),
      model: "claude-sonnet-4-5",
    };
  }
  if (openaiKey) {
    return {
      client: new OpenAI({ apiKey: openaiKey }),
      model: "gpt-4o-mini",
    };
  }
  throw new Error("No AI API key configured. Set BYNARA_API_KEY, ANTHROPIC_API_KEY, or OPENAI_API_KEY.");
}

function classifyAIError(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes("401") || msg.includes("unauthorized") || msg.includes("invalid api key") || msg.includes("authentication")) {
      return "AI API key is invalid or unauthorized. Please check your API key configuration.";
    }
    if (msg.includes("429") || msg.includes("rate limit") || msg.includes("too many requests")) {
      return "AI service rate limit reached. Please wait a moment and try again.";
    }
    if (msg.includes("503") || msg.includes("502") || msg.includes("unavailable") || msg.includes("overloaded")) {
      return "AI service is temporarily unavailable. Please try again shortly.";
    }
    if (msg.includes("no ai api key") || msg.includes("api key configured")) {
      return err.message;
    }
  }
  return "Generation failed. Please try again.";
}

function isUrl(str: string): boolean {
  try {
    const url = new URL(str.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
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

async function parseJobContent(
  ai: { client: OpenAI; model: string },
  content: string
): Promise<{
  company: string;
  role: string;
  contactPerson: string | null;
  jobTrack: JobTrack;
}> {
  const parsePrompt = `You are a job opportunity parser. Extract structured information from the following content.

The content may start with "Source URL: ..." — if the page content is sparse or minimal, use the URL path segments to infer the company name and job title (e.g. "/dodo-payments/developer-relations-engineer" → company "Dodo Payments", role "Developer Relations Engineer").

Content: ${content.slice(0, 4000)}

Respond with ONLY a valid JSON object (no markdown, no explanation, no backticks) containing exactly these fields:
{
  "company": "company name (string)",
  "role": "job title (string)",
  "contactPerson": "name of a hiring manager/recruiter if explicitly mentioned, otherwise null",
  "jobTrack": "devrel" (developer relations/advocacy) or "fde" (forward deployed engineer/solutions engineer) or "product" (product management) or "other"
}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await ai.client.chat.completions.create({
      model: ai.model,
      max_tokens: 300,
      messages: [{ role: "user", content: parsePrompt }],
    });

    const text = response.choices[0]?.message?.content ?? "";
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found");
      const parsed = JSON.parse(jsonMatch[0]);
      if (!parsed.company || !parsed.role) throw new Error("Missing required fields");
      return {
        company: String(parsed.company),
        role: String(parsed.role),
        contactPerson: parsed.contactPerson || null,
        jobTrack: normalizeTrack(parsed.jobTrack),
      };
    } catch {
      if (attempt === 1) {
        // Last-resort: extract company/role from the URL slug in the content
        const urlMatch = content.match(/Source URL:\s*(https?:\/\/[^\s]+)/);
        if (urlMatch) {
          try {
            const { pathname } = new URL(urlMatch[1]);
            const parts = pathname.replace(/^\/|\/$/g, "").split("/");
            const toTitle = (s: string) =>
              s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
            if (parts.length >= 2) {
              return {
                company: toTitle(parts[parts.length - 2]),
                role: toTitle(parts[parts.length - 1]),
                contactPerson: null,
                jobTrack: "other",
              };
            }
          } catch {
            // ignore
          }
        }
        return { company: "Unknown Company", role: "Unknown Role", contactPerson: null, jobTrack: "other" };
      }
    }
  }
  return { company: "Unknown Company", role: "Unknown Role", contactPerson: null, jobTrack: "other" };
}

router.post("/jobs/parse-image", async (req: Request, res: Response) => {
  try {
    const { imageBase64 } = req.body as { imageBase64: string };

    if (!imageBase64?.trim()) {
      res.status(400).json({ error: "imageBase64 is required" });
      return;
    }

    const ai = getAIClient();

    const parsePrompt = `You are a job opportunity parser. Look at this screenshot (job board, LinkedIn, or laptop photo of a job posting) and extract ALL visible job opportunities.

The screenshot may contain multiple job posts. Extract EVERY distinct job opportunity you can find.

Respond with ONLY a valid JSON object (no markdown, no explanation, no backticks) containing exactly these fields:
{
  "jobs": [
    {
      "company": "company name (string, required)",
      "role": "job title (string, required)",
      "contactPerson": "name of a hiring manager/recruiter if explicitly mentioned, otherwise null",
      "jobTrack": "devrel" (developer relations/advocacy) or "fde" (forward deployed engineer/solutions engineer) or "product" (product management) or "other"
    }
  ]
}

Important:
- If the image contains 1 job, return 1 item in the jobs array.
- If it contains 2-3 jobs, return ALL of them.
- If you find more than 3, return only the 3 most distinct/relevant ones.
- Do NOT include entries where both company and role are missing or unclear.
- Return an empty jobs array if no job opportunities are visible.`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await ai.client.chat.completions.create({
        model: ai.model,
        max_tokens: 800,
        messages: [
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: imageBase64 } },
              { type: "text", text: parsePrompt },
            ] as any,
          },
        ],
      });

      const text = response.choices[0]?.message?.content ?? "";
      try {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error("No JSON found");
        const parsed = JSON.parse(jsonMatch[0]);

        if (!Array.isArray(parsed.jobs)) {
          throw new Error("Missing jobs array");
        }

        const validJobs = parsed.jobs
          .filter((j: any) => j && j.company && j.role)
          .map((j: any) => ({
            company: String(j.company),
            role: String(j.role),
            contactPerson: j.contactPerson || null,
            jobTrack: normalizeTrack(j.jobTrack),
          }));

        if (validJobs.length === 0) {
          res.status(422).json({ error: "No job opportunities found in the image" });
          return;
        }

        res.json({ jobs: validJobs.slice(0, 3) });
        return;
      } catch {
        if (attempt === 1) break;
      }
    }

    res.status(422).json({ error: "Could not parse job info from the image" });
  } catch (err) {
    const aiError = classifyAIError(err);
    const isAIError = aiError !== "Generation failed. Please try again.";
    res.status(isAIError ? 500 : 422).json({ error: isAIError ? aiError : "Could not parse image" });
  }
});

router.post("/jobs/fetch-url", async (req: Request, res: Response) => {
  try {
    const { url } = req.body as { url: string };
    if (!url?.trim()) {
      res.status(400).json({ error: "url is required" });
      return;
    }
    if (!isUrl(url)) {
      res.status(400).json({ error: "Not a valid URL" });
      return;
    }

    const jinaUrl = `https://r.jina.ai/${url.trim()}`;
    const response = await fetch(jinaUrl, {
      headers: { Accept: "text/plain" },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      res.status(400).json({ error: "Failed to fetch URL content" });
      return;
    }

    const rawContent = await response.text();
    // Prepend the source URL so the AI can use the slug as a fallback signal
    const content = `Source URL: ${url}\n\n${rawContent}`;
    res.json({ content: content.slice(0, 8000), isUrl: true, resolvedUrl: url });
  } catch {
    res.status(400).json({ error: "Failed to fetch URL content" });
  }
});

router.post("/jobs/parse", async (req: Request, res: Response) => {
  try {
    const { content } = req.body as { content: string };

    if (!content?.trim()) {
      res.status(400).json({ error: "content is required" });
      return;
    }

    const ai = getAIClient();
    const parsed = await parseJobContent(ai, content);

    if (parsed.company === "Unknown Company" && parsed.role === "Unknown Role") {
      res.status(422).json({ error: "Could not parse job info from the content" });
      return;
    }

    res.json(parsed);
  } catch (err) {
    const aiError = classifyAIError(err);
    const isAIError = aiError !== "Generation failed. Please try again.";
    res.status(500).json({ error: isAIError ? aiError : "Could not parse job info" });
  }
});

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

    if (!company?.trim() || !role?.trim()) {
      res.status(400).json({ error: "Company and role are required" });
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
        company: company.trim(),
        role: role.trim(),
        jobUrl: jobUrl?.trim() || null,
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

router.post("/jobs/create", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    const { rawInput, jobUrl, sentBy, senderContext, parsed: preParsed } = req.body as {
      rawInput: string;
      jobUrl?: string | null;
      sentBy?: string;
      senderContext?: string;
      parsed?: {
        company: string;
        role: string;
        contactPerson: string | null;
        jobTrack?: string;
      };
    };

    if (!rawInput?.trim()) {
      res.status(400).json({ error: "rawInput is required" });
      return;
    }

    let ai: { client: OpenAI; model: string };
    try {
      ai = getAIClient();
    } catch (err) {
      res.status(500).json({ error: classifyAIError(err) });
      return;
    }

    let parsed: { company: string; role: string; contactPerson: string | null; jobTrack: JobTrack };
    try {
      const base = preParsed ?? (await parseJobContent(ai, rawInput));
      parsed = { ...base, jobTrack: normalizeTrack(base.jobTrack) };
    } catch (err) {
      res.status(500).json({ error: classifyAIError(err) });
      return;
    }

    if (parsed.company === "Unknown Company" && parsed.role === "Unknown Role") {
      res.status(422).json({ error: "Could not parse job info from the content" });
      return;
    }

    const followUpDate = new Date();
    followUpDate.setDate(followUpDate.getDate() + 7);

    const [job] = await db
      .insert(jobsTable)
      .values({
        id: randomUUID(),
        sessionId: session.id,
        rawInput,
        jobUrl: jobUrl?.trim() || (isUrl(rawInput) ? rawInput.trim() : null),
        sentBy: sentBy || null,
        senderContext: senderContext || null,
        company: parsed.company,
        role: parsed.role,
        contactPerson: parsed.contactPerson || null,
        followUpDate,
        status: "new",
        isDemo: false,
        jobTrack: parsed.jobTrack,
      })
      .returning();

    await awardPoints(session.id, MOMENTUM_POINTS.added);

    res.json(jobRow(job));
  } catch (err) {
    res.status(500).json({ error: classifyAIError(err) });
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
