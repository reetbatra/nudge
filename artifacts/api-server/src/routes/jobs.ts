import { Router, type IRouter, type Request, type Response } from "express";
import { randomUUID } from "crypto";
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@workspace/db";
import { jobsTable, sessionsTable } from "@workspace/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { getOrCreateSession } from "./session";

const router: IRouter = Router();

const FREE_KIT_LIMIT = 3;

function getAnthropicClient() {
  return new Anthropic({ apiKey: process.env["ANTHROPIC_API_KEY"] });
}

router.get("/jobs/stats", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    const rows = await db
      .select({ status: jobsTable.status, count: sql<number>`count(*)::int` })
      .from(jobsTable)
      .where(eq(jobsTable.sessionId, session.id))
      .groupBy(jobsTable.status);

    const stats: Record<string, number> = {
      new: 0,
      in_progress: 0,
      applied: 0,
      following_up: 0,
      done: 0,
    };
    let total = 0;

    for (const row of rows) {
      if (row.status in stats) {
        stats[row.status] = row.count;
        total += row.count;
      }
    }

    res.json({ ...stats, total });
  } catch (err) {
    res.status(500).json({ error: "Failed to get board stats" });
  }
});

router.post("/jobs/generate", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);

    if (session.kitCount >= FREE_KIT_LIMIT && !session.isSubscribed) {
      res.status(402).json({ error: "Kit limit reached. Subscribe to continue." });
      return;
    }

    const { rawInput, sentBy, senderContext } = req.body as {
      rawInput: string;
      sentBy?: string;
      senderContext?: string;
    };

    if (!rawInput?.trim()) {
      res.status(400).json({ error: "rawInput is required" });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const sendEvent = (data: unknown) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    const anthropic = getAnthropicClient();

    const parsePrompt = `You are a job opportunity parser. Extract structured information from the following job input.

Input: ${rawInput}
Sent by: ${sentBy || "unknown"}
Context: ${senderContext || "none provided"}

Respond with a JSON object (no markdown) containing:
{
  "company": "company name",
  "role": "job title",
  "actionType": "apply" | "connect" | "refer",
  "contactPerson": "name if mentioned, or null",
  "sourcePlatform": "linkedin" | "twitter" | "job_site" | "text"
}`;

    const parseResponse = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 500,
      messages: [{ role: "user", content: parsePrompt }],
    });

    let parsed: {
      company: string;
      role: string;
      actionType: string;
      contactPerson: string | null;
      sourcePlatform: string;
    };

    try {
      const text = parseResponse.content[0].type === "text" ? parseResponse.content[0].text : "{}";
      parsed = JSON.parse(text);
    } catch {
      parsed = {
        company: "Unknown Company",
        role: "Unknown Role",
        actionType: "apply",
        contactPerson: null,
        sourcePlatform: "text",
      };
    }

    const generatePrompt = `You are helping an ADHD job seeker activate a job opportunity. Write a warm, personalized outreach kit.

Job: ${parsed.role} at ${parsed.company}
Action type: ${parsed.actionType}
Forwarded by: ${sentBy || "a friend"}
Their note: ${senderContext || "they thought you'd be a good fit"}
${parsed.contactPerson ? `Contact person: ${parsed.contactPerson}` : ""}

Write a cold outreach email (3-4 short paragraphs, no fluff, genuine and specific). 
Be direct and warm. Reference ${sentBy ? sentBy : "the referral"}.
Start writing the email immediately with "Subject:".`;

    let coldOutreach = "";

    const stream = anthropic.messages.stream({
      model: "claude-sonnet-4-5",
      max_tokens: 600,
      messages: [{ role: "user", content: generatePrompt }],
    });

    for await (const chunk of stream) {
      if (
        chunk.type === "content_block_delta" &&
        chunk.delta.type === "text_delta"
      ) {
        coldOutreach += chunk.delta.text;
        sendEvent({ chunk: chunk.delta.text });
      }
    }

    const resumeTodoPrompt = `Given this job: ${parsed.role} at ${parsed.company}
Write a concise resume todo list (3-4 bullet points, what to update/highlight). Be specific. Return only the bullet points, no intro.`;

    const resumeResponse = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 300,
      messages: [{ role: "user", content: resumeTodoPrompt }],
    });

    const resumeTodo =
      resumeResponse.content[0].type === "text"
        ? resumeResponse.content[0].text
        : "• Update your resume to highlight relevant experience";

    const referralAsk =
      parsed.actionType === "refer" && parsed.contactPerson
        ? `Hey ${parsed.contactPerson}, I saw this ${parsed.role} role at ${parsed.company} and I'm really interested. Would you be up for a quick referral? I'll send you my resume and a note you can forward to the hiring team.`
        : null;

    const followUpDate = new Date();
    followUpDate.setDate(followUpDate.getDate() + 5);

    const jobId = randomUUID();

    await db
      .update(sessionsTable)
      .set({ kitCount: session.kitCount + 1, updatedAt: new Date() })
      .where(eq(sessionsTable.id, session.id));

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
      })
      .returning();

    sendEvent({
      job: {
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
        status: job.status,
      },
    });

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: "Generation failed" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "Generation failed" })}\n\n`);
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
      .where(eq(jobsTable.sessionId, session.id))
      .orderBy(jobsTable.createdAt);

    res.json(
      jobs.map((job) => ({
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
        status: job.status,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: "Failed to list jobs" });
  }
});

router.get("/jobs/:id", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const { id } = req.params;

    const rows = await db
      .select()
      .from(jobsTable)
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    const job = rows[0];
    res.json({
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
      status: job.status,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get job" });
  }
});

router.patch("/jobs/:id", async (req: Request, res: Response) => {
  try {
    const session = await getOrCreateSession(req, res);
    const { id } = req.params;
    const { status, company, role } = req.body as {
      status?: string;
      company?: string;
      role?: string;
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

    const updates: Partial<{
      status: string;
      company: string;
      role: string;
    }> = {};
    if (status) updates.status = status;
    if (company) updates.company = company;
    if (role) updates.role = role;

    const [updated] = await db
      .update(jobsTable)
      .set(updates)
      .where(and(eq(jobsTable.id, id), eq(jobsTable.sessionId, session.id)))
      .returning();

    res.json({
      id: updated.id,
      createdAt: updated.createdAt,
      rawInput: updated.rawInput,
      sourcePlatform: updated.sourcePlatform,
      sentBy: updated.sentBy,
      senderContext: updated.senderContext,
      company: updated.company,
      role: updated.role,
      actionType: updated.actionType,
      contactPerson: updated.contactPerson,
      coldOutreach: updated.coldOutreach,
      referralAsk: updated.referralAsk,
      resumeTodo: updated.resumeTodo,
      followUpDate: updated.followUpDate,
      status: updated.status,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to update job" });
  }
});

export default router;
