import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";

const mockOpenAICreate = vi.hoisted(() => vi.fn());
const mockDbSelect = vi.hoisted(() => vi.fn());
const mockDbInsert = vi.hoisted(() => vi.fn());
const mockDbUpdate = vi.hoisted(() => vi.fn());

vi.mock("openai", () => {
  class MockOpenAI {
    chat = { completions: { create: mockOpenAICreate } };
    constructor(_opts: unknown) {}
  }
  return { default: MockOpenAI };
});

vi.mock("@workspace/db", () => ({
  db: {
    select: mockDbSelect,
    insert: mockDbInsert,
    update: mockDbUpdate,
  },
}));

vi.mock("@workspace/db/schema", () => ({
  jobsTable: { id: "id", sessionId: "session_id", isPublic: "is_public" },
  sessionsTable: { id: "id", kitCount: "kit_count" },
}));

vi.mock("drizzle-orm", () => ({
  eq: vi.fn().mockReturnValue({ type: "eq" }),
  and: vi.fn().mockReturnValue({ type: "and" }),
  sql: vi.fn().mockReturnValue({ type: "sql" }),
}));

import app from "../../app";

const MOCK_SESSION_ID = "test-session-001";

const makeSession = (overrides: Partial<{
  kitCount: number;
  isSubscribed: boolean;
  trialEndAt: Date | null;
}> = {}) => ({
  id: MOCK_SESSION_ID,
  kitCount: 0,
  isSubscribed: false,
  trialEndAt: null,
  dodoSubscriptionId: null,
  userEmail: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeJob = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: "job-abc-123",
  sessionId: MOCK_SESSION_ID,
  createdAt: new Date(),
  rawInput: "https://linkedin.com/jobs/view/senior-devrel-dodo-payments",
  sourcePlatform: "linkedin",
  sentBy: "Harkirat",
  senderContext: "thought you'd be perfect",
  company: "Dodo Payments",
  role: "Senior DevRel",
  actionType: "apply",
  contactPerson: null,
  coldOutreach: "Subject: Senior DevRel at Dodo Payments\n\nHi team...",
  referralAsk: null,
  resumeTodo: "• Highlight developer relations experience\n• Showcase API docs you've written",
  followUpDate: new Date(Date.now() + 7 * 86400000),
  followUpEmail: null,
  emailSentAt: null,
  status: "new",
  isDemo: false,
  isPublic: false,
  ...overrides,
});

function makeSelectChain(resultsByCall: unknown[][]) {
  let callIndex = 0;
  return {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockImplementation(() => {
      const result = resultsByCall[callIndex] ?? [];
      callIndex++;
      return Promise.resolve(result);
    }),
    groupBy: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
  };
}

function makeUpdateChain(returning: unknown[]) {
  return {
    set: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue(returning),
  };
}

function makeInsertChain(returning: unknown[]) {
  return {
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue(returning),
  };
}

function makeAsyncSSEStream(chunks: string[]) {
  return {
    [Symbol.asyncIterator]: async function* () {
      for (const chunk of chunks) {
        yield { choices: [{ delta: { content: chunk } }] };
      }
    },
  };
}

function setupGenerate(session: ReturnType<typeof makeSession>, job: ReturnType<typeof makeJob>) {
  mockDbSelect.mockReturnValue(makeSelectChain([[session]]));
  const updateChain = makeUpdateChain([session]);
  mockDbUpdate.mockReturnValue(updateChain);
  const insertChain = makeInsertChain([job]);
  mockDbInsert.mockReturnValue(insertChain);
  return { updateChain, insertChain };
}

describe("POST /api/jobs/generate — valid LinkedIn job URL flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env["ANTHROPIC_API_KEY"];
    process.env["Z_AI_API_KEY"] = "valid-test-key";
  });

  afterEach(() => {
    delete process.env["Z_AI_API_KEY"];
  });

  it("streams cold outreach chunks, saves job to DB, and returns job id in final SSE event", async () => {
    const session = makeSession({ kitCount: 0 });
    const job = makeJob();
    setupGenerate(session, job);

    let callCount = 0;
    mockOpenAICreate.mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return makeAsyncSSEStream(["Subject: Senior DevRel\n\n", "Hi team, "]);
      }
      return {
        choices: [{ message: { content: "• Highlight DevRel experience" } }],
      };
    });

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "https://linkedin.com/jobs/view/senior-devrel-dodo-payments",
        sentBy: "Harkirat",
        senderContext: "thought you'd be perfect",
        parsed: {
          company: "Dodo Payments",
          role: "Senior DevRel",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "linkedin",
        },
      });

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/event-stream/);

    const lines = res.text.split("\n").filter((l) => l.startsWith("data: "));
    const chunkLines = lines.filter((l) => l.includes('"chunk"'));
    const jobLine = lines.find((l) => l.includes('"job"'));
    const doneLine = lines.find((l) => l === "data: [DONE]");

    expect(chunkLines.length).toBeGreaterThan(0);
    expect(jobLine).toBeDefined();
    expect(doneLine).toBeDefined();

    const jobEvent = JSON.parse(jobLine!.slice(6)) as { job: { id: string } };
    expect(jobEvent.job.id).toBe("job-abc-123");

    expect(mockOpenAICreate).toHaveBeenCalledTimes(2);
  });
});

describe("POST /api/jobs/generate — missing or invalid API key", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env["ANTHROPIC_API_KEY"];
    delete process.env["Z_AI_API_KEY"];
  });

  it("returns 500 with a clear error message when no API key is configured", async () => {
    const session = makeSession({ kitCount: 0 });
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));
    mockDbUpdate.mockReturnValue(makeUpdateChain([session]));

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "Software Engineer at Stripe",
        parsed: {
          company: "Stripe",
          role: "Software Engineer",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "text",
        },
      });

    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/No AI API key configured/i);
    expect(mockOpenAICreate).not.toHaveBeenCalled();
  });

  it("emits SSE error event with unauthorized message when API key is invalid (401)", async () => {
    process.env["Z_AI_API_KEY"] = "bad-key";

    const session = makeSession({ kitCount: 0 });
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));
    mockDbUpdate.mockReturnValue(makeUpdateChain([session]));

    const authErr = new Error("401 Unauthorized: invalid api key");
    mockOpenAICreate.mockRejectedValue(authErr);

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "Product Manager at Acme",
        parsed: {
          company: "Acme",
          role: "Product Manager",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "text",
        },
      });

    expect(res.status).toBe(200);
    const errorLines = res.text
      .split("\n")
      .filter((l) => l.startsWith("data: ") && l.includes('"error"'));
    expect(errorLines.length).toBeGreaterThan(0);
    const event = JSON.parse(errorLines[0].slice(6)) as { error: string };
    expect(event.error).toMatch(/invalid or unauthorized/i);

    delete process.env["Z_AI_API_KEY"];
  });
});

describe("POST /api/jobs/generate — kit limit enforcement (free tier)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["Z_AI_API_KEY"] = "valid-test-key";
  });

  afterEach(() => {
    delete process.env["Z_AI_API_KEY"];
  });

  it("returns 402 when kitCount is 3 and user is not subscribed and not in trial", async () => {
    const session = makeSession({ kitCount: 3, isSubscribed: false, trialEndAt: null });
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "Engineer at Google",
        parsed: {
          company: "Google",
          role: "Engineer",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "text",
        },
      });

    expect(res.status).toBe(402);
    expect(res.body.error).toMatch(/kit limit reached/i);
    expect(mockOpenAICreate).not.toHaveBeenCalled();
  });

  it("returns 402 when kitCount is above 3 and user is not subscribed", async () => {
    const session = makeSession({ kitCount: 5, isSubscribed: false, trialEndAt: null });
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "Engineer at Facebook",
        parsed: {
          company: "Facebook",
          role: "Engineer",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "text",
        },
      });

    expect(res.status).toBe(402);
    expect(res.body.error).toMatch(/kit limit reached/i);
  });

  it("allows generation when isSubscribed is true even if kitCount exceeds 3", async () => {
    const session = makeSession({ kitCount: 10, isSubscribed: true });
    const job = makeJob({ id: "subscribed-job-001" });
    setupGenerate(session, job);

    let callCount = 0;
    mockOpenAICreate.mockImplementation(async () => {
      callCount++;
      if (callCount === 1) return makeAsyncSSEStream(["Subscribed user kit!"]);
      return { choices: [{ message: { content: "• Update resume" } }] };
    });

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "Engineer at Google",
        parsed: {
          company: "Google",
          role: "Engineer",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "text",
        },
      });

    expect(res.status).toBe(200);
    expect(res.text).toContain('"job"');
  });

  it("allows generation when an active trial is set even if kitCount exceeds 3", async () => {
    const trialEnd = new Date(Date.now() + 2 * 86400000);
    const session = makeSession({ kitCount: 5, isSubscribed: false, trialEndAt: trialEnd });
    const job = makeJob({ id: "trial-job-001" });
    setupGenerate(session, job);

    let callCount = 0;
    mockOpenAICreate.mockImplementation(async () => {
      callCount++;
      if (callCount === 1) return makeAsyncSSEStream(["Trial kit!"]);
      return { choices: [{ message: { content: "• Update resume" } }] };
    });

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "Engineer at Meta",
        parsed: {
          company: "Meta",
          role: "Engineer",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "text",
        },
      });

    expect(res.status).toBe(200);
    expect(res.text).toContain('"job"');
  });
});

describe("PATCH /api/jobs/:id — status update reflected on Board", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["Z_AI_API_KEY"] = "valid-test-key";
  });

  afterEach(() => {
    delete process.env["Z_AI_API_KEY"];
  });

  it("updates job status to 'applied' and returns updated job", async () => {
    const session = makeSession();
    const existingJob = makeJob({ status: "new" });
    const updatedJob = makeJob({ status: "applied" });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ status: "applied" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("applied");
    expect(res.body.id).toBe(existingJob.id);
    expect(updateChain.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: "applied" })
    );
  });

  it("updates isPublic for share kit functionality", async () => {
    const session = makeSession();
    const existingJob = makeJob({ isPublic: false });
    const updatedJob = makeJob({ isPublic: true });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ isPublic: true });

    expect(res.status).toBe(200);
    expect(res.body.isPublic).toBe(true);
    expect(updateChain.set).toHaveBeenCalledWith(
      expect.objectContaining({ isPublic: true })
    );
  });

  it("updates resumeTodo for inline editing on kit page", async () => {
    const session = makeSession();
    const existingJob = makeJob({ resumeTodo: "• Old todo" });
    const updatedJob = makeJob({ resumeTodo: "• Updated todo\n• New item" });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ resumeTodo: "• Updated todo\n• New item" });

    expect(res.status).toBe(200);
    expect(res.body.resumeTodo).toBe("• Updated todo\n• New item");
    expect(updateChain.set).toHaveBeenCalledWith(
      expect.objectContaining({ resumeTodo: "• Updated todo\n• New item" })
    );
  });

  it("returns 404 when job does not belong to the current session", async () => {
    const session = makeSession();
    mockDbSelect.mockReturnValue(makeSelectChain([[session], []]));

    const res = await request(app)
      .patch("/api/jobs/nonexistent-job-id")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ status: "applied" });

    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/job not found/i);
  });
});

describe("POST /api/jobs/generate — malformed input and AI errors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["Z_AI_API_KEY"] = "valid-test-key";
  });

  afterEach(() => {
    delete process.env["Z_AI_API_KEY"];
  });

  it("returns 400 when rawInput is missing or empty", async () => {
    const session = makeSession({ kitCount: 0 });
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/rawInput is required/i);
  });

  it("emits SSE error event with rate limit message when AI returns 429", async () => {
    const session = makeSession({ kitCount: 0 });
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));
    mockDbUpdate.mockReturnValue(makeUpdateChain([session]));

    const rateLimitErr = new Error("429 Too Many Requests: rate limit exceeded");
    mockOpenAICreate.mockRejectedValue(rateLimitErr);

    const res = await request(app)
      .post("/api/jobs/generate")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "Some job opportunity",
        parsed: {
          company: "Acme",
          role: "Engineer",
          actionType: "apply",
          contactPerson: null,
          sourcePlatform: "text",
        },
      });

    expect(res.status).toBe(200);
    const errorLines = res.text
      .split("\n")
      .filter((l) => l.startsWith("data: ") && l.includes('"error"'));
    expect(errorLines.length).toBeGreaterThan(0);
    const event = JSON.parse(errorLines[0].slice(6)) as { error: string };
    expect(event.error).toMatch(/rate limit/i);
  });
});
