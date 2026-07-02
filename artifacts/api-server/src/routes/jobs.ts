import { Router, type IRouter, type Request, type Response } from "express";
import { randomUUID } from "crypto";
import OpenAI from "openai";
import { db } from "@workspace/db";
import { jobsTable, sessionsTable } from "@workspace/db/schema";
import { and, eq, sql, isNull, lte, or } from "drizzle-orm";
import { getOrCreateSession } from "./session";

const router: IRouter = Router();

const DEMO_SESSION_ID = "demo-session-nudge-001";

const JOB_TRACKS = ["devrel", "fde", "product", "other"] as const;
type JobTrack = (typeof JOB_TRACKS)[number];

function normalizeTrack(value: unknown): JobTrack {
  return (JOB_TRACKS as readonly string[]).includes(value as string) ? (value as JobTrack) : "other";
}

// Momentum points: cumulative only, never reset or deducted. Streaks punish
// gaps and create a shame spiral for ADHD users — a number that only ever
// goes up keeps the reward loop purely positive.
const MOMENTUM_POINTS = {
  kitGenerated: 1,
  movedToOutreach: 3,
  movedToApplied: 5,
  referralAdvanced: 2,
} as const;

async function awardPoints(sessionId: string, points: number): Promise<void> {
  if (points <= 0) return;
  await db
    .update(sessionsTable)
    .set({ momentumPoints: sql`${sessionsTable.momentumPoints} + ${points}`, updatedAt: new Date() })
    .where(eq(sessionsTable.id, sessionId));
}

// Track-specific guidance folded into the cold outreach / resume prompts so
// the same "apply" action reads right whether it's a DevRel, FDE, or PM role.
const TRACK_GUIDANCE: Record<JobTrack, { outreach: string; resume: string }> = {
  devrel: {
    outreach:
      "This is a Developer Relations / Advocacy role. Emphasize genuine enthusiasm for developer experience, community-building, technical content (docs, tutorials, talks), and bridging engineering with external developers. Sound like someone who has actually used and loved developer tools, not a generic applicant.",
    resume:
      "Prioritize: technical content written (docs, blog posts, tutorials), talks or workshops given, open-source or community contributions, developer support/community metrics, and any bridge-between-eng-and-users experience.",
  },
  fde: {
    outreach:
      "This is a Forward Deployed Engineer role. Emphasize comfort being embedded directly with customers, translating messy real-world requirements into shipped solutions fast, cross-functional technical breadth, and an ownership mentality under ambiguity. Sound hands-on and outcome-obsessed, not process-heavy.",
    resume:
      "Prioritize: customer-facing technical delivery, rapid prototyping under real constraints, cross-stack versatility (not a single narrow specialty), and concrete customer outcomes with numbers where possible.",
  },
  product: {
    outreach:
      "This is a Product role. Emphasize user research rigor, metrics-driven prioritization, and cross-functional leadership across engineering/design/go-to-market. Sound like someone who can articulate both the 'why' and the measurable impact of what they shipped.",
    resume:
      "Prioritize: shipped features with measurable impact (numbers, %, user outcomes), user research conducted, roadmap ownership, and stakeholder alignment across teams.",
  },
  other: {
    outreach: "",
    resume: "",
  },
};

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
    sourcePlatform: job.sourcePlatform,
    sentBy: job.sentBy,
    senderContext: job.senderContext,
    company: job.company,
    role: job.role,
    actionType: job.actionType,
    contactPerson: job.contactPerson,
    coldOutreach: job.coldOutreach,
    referralAsk: job.referralAsk,
    resumeTodo: job.resumeTodo,
    followUpDate: job.followUpDate,
    followUpEmail: job.followUpEmail,
    emailSentAt: job.emailSentAt,
    status: job.status,
    referralStatus: job.referralStatus,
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
  content: string,
  sentBy?: string,
  senderContext?: string
): Promise<{
  company: string;
  role: string;
  actionType: string;
  contactPerson: string | null;
  sourcePlatform: string;
  jobTrack: JobTrack;
}> {
  const parsePrompt = `You are a job opportunity parser. Extract structured information from the following content.

The content may start with "Source URL: ..." — if the page content is sparse or minimal, use the URL path segments to infer the company name and job title (e.g. "/dodo-payments/developer-relations-engineer" → company "Dodo Payments", role "Developer Relations Engineer").

Content: ${content.slice(0, 4000)}
Sent by: ${sentBy || "unknown"}
Context: ${senderContext || "none provided"}

Respond with ONLY a valid JSON object (no markdown, no explanation, no backticks) containing exactly these fields:
{
  "company": "company name (string)",
  "role": "job title (string)",
  "actionType": "apply" or "connect" or "refer",
  "contactPerson": "name if explicitly mentioned, otherwise null",
  "sourcePlatform": "linkedin" or "twitter" or "job_site" or "text",
  "jobTrack": "devrel" (developer relations/advocacy) or "fde" (forward deployed engineer/solutions engineer) or "product" (product management) or "other"
}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await ai.client.chat.completions.create({
      model: ai.model,
      max_tokens: 500,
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
        actionType: ["apply", "connect", "refer"].includes(parsed.actionType)
          ? parsed.actionType
          : "apply",
        contactPerson: parsed.contactPerson || null,
        sourcePlatform: ["linkedin", "twitter", "job_site", "text"].includes(
          parsed.sourcePlatform
        )
          ? parsed.sourcePlatform
          : "text",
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
                actionType: "apply",
                contactPerson: null,
                sourcePlatform: "job_site",
                jobTrack: "other",
              };
            }
          } catch {
            // ignore
          }
        }
        return {
          company: "Unknown Company",
          role: "Unknown Role",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "text",
          jobTrack: "other",
        };
      }
    }
  }
  return {
    company: "Unknown Company",
    role: "Unknown Role",
    actionType: "apply",
    contactPerson: null,
    sourcePlatform: "text",
    jobTrack: "other",
  };
}

router.post("/jobs/parse-image", async (req: Request, res: Response) => {
  try {
    const { imageBase64, sentBy, senderContext } = req.body as {
      imageBase64: string;
      sentBy?: string;
      senderContext?: string;
    };

    if (!imageBase64?.trim()) {
      res.status(400).json({ error: "imageBase64 is required" });
      return;
    }

    const ai = getAIClient();

    const parsePrompt = `You are a job opportunity parser. Look at this screenshot (WhatsApp, Twitter, LinkedIn, or laptop photo of a job) and extract ALL visible job opportunities.

Sent by: ${sentBy || "unknown"}
Context: ${senderContext || "none provided"}

The screenshot may contain multiple job posts, links, or messages. Extract EVERY distinct job opportunity you can find.

Respond with ONLY a valid JSON object (no markdown, no explanation, no backticks) containing exactly these fields:
{
  "jobs": [
    {
      "company": "company name (string, required)",
      "role": "job title (string, required)",
      "actionType": "apply" or "connect" or "refer",
      "contactPerson": "name if explicitly mentioned, otherwise null",
      "sourcePlatform": "linkedin" or "twitter" or "job_site" or "text",
      "jobTrack": "devrel" (developer relations/advocacy) or "fde" (forward deployed engineer/solutions engineer) or "product" (product management) or "other"
    }
  ]
}

Important:
- If the image contains 1 job, return 1 item in the jobs array.
- If it contains 2-3 jobs (e.g., multiple WhatsApp messages with links), return ALL of them.
- If you find more than 3, return only the 3 most distinct/relevant ones.
- Do NOT include entries where both company and role are missing or unclear.
- Return an empty jobs array if no job opportunities are visible.`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await ai.client.chat.completions.create({
        model: ai.model,
        max_tokens: 1200,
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
          // Fallback: try single-object format for backward compatibility
          if (parsed.company && parsed.role) {
            res.json({
              jobs: [{
                company: String(parsed.company),
                role: String(parsed.role),
                actionType: ["apply", "connect", "refer"].includes(parsed.actionType)
                  ? parsed.actionType
                  : "apply",
                contactPerson: parsed.contactPerson || null,
                sourcePlatform: ["linkedin", "twitter", "job_site", "text"].includes(
                  parsed.sourcePlatform
                )
                  ? parsed.sourcePlatform
                  : "text",
                jobTrack: normalizeTrack(parsed.jobTrack),
              }]
            });
            return;
          }
          throw new Error("Missing jobs array");
        }

        const validJobs = parsed.jobs
          .filter((j: any) => j && j.company && j.role)
          .map((j: any) => ({
            company: String(j.company),
            role: String(j.role),
            actionType: ["apply", "connect", "refer"].includes(j.actionType)
              ? j.actionType
              : "apply",
            contactPerson: j.contactPerson || null,
            sourcePlatform: ["linkedin", "twitter", "job_site", "text"].includes(
              j.sourcePlatform
            )
              ? j.sourcePlatform
              : "text",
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
    const { content, sentBy, senderContext } = req.body as {
      content: string;
      sentBy?: string;
      senderContext?: string;
    };

    if (!content?.trim()) {
      res.status(400).json({ error: "content is required" });
      return;
    }

    const ai = getAIClient();
    const parsed = await parseJobContent(ai, content, sentBy, senderContext);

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
    const { company, role, actionType, status, contactPerson, sentBy, coldOutreach, referralAsk, jobTrack } = req.body as {
      company: string;
      role: string;
      actionType?: string;
      status?: string;
      contactPerson?: string | null;
      sentBy?: string | null;
      coldOutreach?: string | null;
      referralAsk?: string | null;
      jobTrack?: string;
    };

    if (!company?.trim() || !role?.trim()) {
      res.status(400).json({ error: "Company and role are required" });
      return;
    }

    const followUpDate = new Date();
    followUpDate.setDate(followUpDate.getDate() + 3);

    const [job] = await db
      .insert(jobsTable)
      .values({
        id: randomUUID(),
        sessionId: session.id,
        company: company.trim(),
        role: role.trim(),
        actionType: actionType?.trim() || "apply",
        status: status?.trim() || "new",
        contactPerson: contactPerson?.trim() || null,
        sentBy: sentBy?.trim() || null,
        coldOutreach: coldOutreach?.trim() || "",
        referralAsk: referralAsk?.trim() || null,
        resumeTodo: "",
        followUpDate,
        isDemo: false,
        jobTrack: normalizeTrack(jobTrack),
      })
      .returning();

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

    if (total === 0) {
      rows = await db
        .select({ status: jobsTable.status, count: sql<number>`count(*)::int` })
        .from(jobsTable)
        .where(and(eq(jobsTable.sessionId, DEMO_SESSION_ID), eq(jobsTable.isArchived, false)))
        .groupBy(jobsTable.status);
    }

    const stats: Record<string, number> = {
      new: 0,
      outreach: 0,
      in_progress: 0,
      applied: 0,
      following_up: 0,
      done: 0,
      passed: 0,
    };
    let finalTotal = 0;

    for (const row of rows) {
      if (row.status in stats) {
        stats[row.status] = row.count;
        finalTotal += row.count;
      }
    }

    // Win counters — this month
    const monthApps = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobsTable)
      .where(
        and(
          eq(jobsTable.sessionId, session.id),
          eq(jobsTable.status, "applied"),
          sql`${jobsTable.createdAt} >= ${startOfMonth}`,
        ),
      )
      .then((r) => r[0]?.count ?? 0);

    const monthOutreach = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(jobsTable)
      .where(
        and(
          eq(jobsTable.sessionId, session.id),
          sql`${jobsTable.coldOutreach} IS NOT NULL AND ${jobsTable.coldOutreach} <> ''`,
          sql`${jobsTable.createdAt} >= ${startOfMonth}`,
        ),
      )
      .then((r) => r[0]?.count ?? 0);

    res.json({
      ...stats,
      total: finalTotal,
      applicationsThisMonth: monthApps,
      outreachThisMonth: monthOutreach,
    });
  } catch {
    res.status(500).json({ error: "Failed to get board stats" });
  }
});

router.post("/jobs/generate", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    const { rawInput, sentBy, senderContext, parsed: preParsed } = req.body as {
      rawInput: string;
      sentBy?: string;
      senderContext?: string;
      parsed?: {
        company: string;
        role: string;
        actionType: string;
        contactPerson: string | null;
        sourcePlatform: string;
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

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const sendEvent = (data: unknown) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    let parsed: {
      company: string;
      role: string;
      actionType: string;
      contactPerson: string | null;
      sourcePlatform: string;
      jobTrack: JobTrack;
    };

    try {
      const base = preParsed ?? (await parseJobContent(ai, rawInput, sentBy, senderContext));
      parsed = { ...base, jobTrack: normalizeTrack(base.jobTrack) };
    } catch (err) {
      sendEvent({ error: classifyAIError(err) });
      res.end();
      return;
    }

    const trackGuidance = TRACK_GUIDANCE[parsed.jobTrack];

    const generatePrompt = `You are helping an ADHD job seeker activate a job opportunity. Write a warm, personalized outreach kit.

Job: ${parsed.role} at ${parsed.company}
Action type: ${parsed.actionType}
Forwarded by: ${sentBy || "a friend"}
Their note: ${senderContext || "they thought you'd be a good fit"}
${parsed.contactPerson ? `Contact person: ${parsed.contactPerson}` : ""}
${trackGuidance.outreach ? `\n${trackGuidance.outreach}\n` : ""}
Write a cold outreach email (3-4 short paragraphs, no fluff, genuine and specific).
Be direct and warm. Reference ${sentBy ? sentBy : "the referral"}.
Start writing the email immediately with "Subject:".`;

    let coldOutreach = "";

    try {
      const stream = await ai.client.chat.completions.create({
        model: ai.model,
        max_tokens: 600,
        stream: true,
        messages: [{ role: "user", content: generatePrompt }],
      });

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) {
          coldOutreach += delta;
          sendEvent({ chunk: delta });
        }
      }
    } catch (err) {
      sendEvent({ error: classifyAIError(err) });
      res.end();
      return;
    }

    let resumeTodo = "• Update your resume to highlight relevant experience";
    try {
      const resumeTodoPrompt = `Given this job: ${parsed.role} at ${parsed.company}
${trackGuidance.resume ? `${trackGuidance.resume}\n` : ""}Write a concise resume todo list (3-4 bullet points starting with •, what to update/highlight). Be specific. Return only the bullet points, no intro text.`;

      const resumeResponse = await ai.client.chat.completions.create({
        model: ai.model,
        max_tokens: 300,
        messages: [{ role: "user", content: resumeTodoPrompt }],
      });

      resumeTodo =
        resumeResponse.choices[0]?.message?.content ??
        "• Update your resume to highlight relevant experience";
    } catch (err) {
      sendEvent({ warning: "Resume todo could not be generated: " + classifyAIError(err) });
    }

    const referralAsk =
      parsed.actionType === "refer" && parsed.contactPerson
        ? `Hey ${parsed.contactPerson}, I saw this ${parsed.role} role at ${parsed.company} and I'm really interested. Would you be up for a quick referral? I'll send you my resume and a note you can forward to the hiring team.`
        : parsed.actionType === "refer"
        ? `Hi, I saw this ${parsed.role} role at ${parsed.company} and I'm really interested. Would you be up for a quick referral? I'll send over my resume and a short note.`
        : null;

    const followUpDate = new Date();
    followUpDate.setDate(followUpDate.getDate() + 7);

    const jobId = randomUUID();

    const [job] = await db
      .insert(jobsTable)
      .values({
        id: jobId,
        sessionId: session.id,
        rawInput,
        sourcePlatform: parsed.sourcePlatform,
        sentBy: sentBy || null,
        senderContext: senderContext || null,
        company: parsed.company,
        role: parsed.role,
        actionType: parsed.actionType,
        contactPerson: parsed.contactPerson || null,
        coldOutreach,
        referralAsk,
        resumeTodo,
        followUpDate,
        status: "new",
        isDemo: false,
        jobTrack: parsed.jobTrack,
      })
      .returning();

    await awardPoints(session.id, MOMENTUM_POINTS.kitGenerated);

    sendEvent({ job: jobRow(job) });
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: classifyAIError(err) });
    } else {
      res.write(`data: ${JSON.stringify({ error: classifyAIError(err) })}\n\n`);
      res.end();
    }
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
            sourcePlatform: j.sourcePlatform,
            sentBy: j.sentBy,
            senderContext: j.senderContext,
            company: j.company,
            role: j.role,
            actionType: j.actionType,
            contactPerson: j.contactPerson,
            coldOutreach: j.coldOutreach,
            referralAsk: j.referralAsk,
            resumeTodo: j.resumeTodo,
            followUpDate: j.followUpDate,
            status: j.status,
            isDemo: true,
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
          eq(jobsTable.status, "new"),
          or(isNull(jobsTable.snoozedUntil), lte(jobsTable.snoozedUntil, new Date())),
        ),
      )
      .orderBy(jobsTable.createdAt);

    if (rows.length === 0) {
      res.status(404).json({ error: "No jobs need action today. Great work!" });
      return;
    }

    // Priority: oldest first, then friend-sent (has sentBy) before self-added
    const prioritized = [...rows].sort((a, b) => {
      const aHasFriend = a.sentBy ? 1 : 0;
      const bHasFriend = b.sentBy ? 1 : 0;
      if (aHasFriend !== bHasFriend) return bHasFriend - aHasFriend;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    res.json(jobRow(prioritized[0]));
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

    const friendName = sentBy || existing[0].sentBy || "there";
    const declineText = message ||
      `Hey ${friendName}, thanks so much for sending this my way! I took a close look and while it's a solid opportunity, it's not quite the right fit for what I'm targeting right now. Really appreciate you keeping me in mind — means a lot!`;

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
    const { status, company, role, resumeTodo, referralStatus } = req.body as {
      status?: string;
      company?: string;
      role?: string;
      resumeTodo?: string;
      referralStatus?: string;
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

    const updates: Partial<{ status: string; company: string; role: string; resumeTodo: string; referralStatus: string }> = {};
    if (status) updates.status = status;
    if (company) updates.company = company;
    if (role) updates.role = role;
    if (resumeTodo !== undefined) updates.resumeTodo = resumeTodo;
    if (referralStatus !== undefined) updates.referralStatus = referralStatus;

    const [updated] = await db
      .update(jobsTable)
      .set(updates)
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .returning();

    const prevStatus = existing[0].status;
    let points = 0;
    if (status && status !== prevStatus) {
      if (status === "outreach") points += MOMENTUM_POINTS.movedToOutreach;
      if (status === "applied") points += MOMENTUM_POINTS.movedToApplied;
    }
    if (referralStatus !== undefined && referralStatus !== existing[0].referralStatus) {
      points += MOMENTUM_POINTS.referralAdvanced;
    }
    await awardPoints(session.id, points);

    res.json(jobRow(updated));
  } catch {
    res.status(500).json({ error: "Failed to update job" });
  }
});


export default router;
