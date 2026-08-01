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
  jobsTable: { id: "id", sessionId: "session_id" },
  sessionsTable: { id: "id" },
}));

vi.mock("drizzle-orm", () => ({
  eq: vi.fn().mockReturnValue({ type: "eq" }),
  and: vi.fn().mockReturnValue({ type: "and" }),
  or: vi.fn().mockReturnValue({ type: "or" }),
  sql: vi.fn().mockReturnValue({ type: "sql" }),
  isNull: vi.fn().mockReturnValue({ type: "isNull" }),
  isNotNull: vi.fn().mockReturnValue({ type: "isNotNull" }),
  lte: vi.fn().mockReturnValue({ type: "lte" }),
}));

import app from "../../app";

const MOCK_SESSION_ID = "test-session-001";

const makeSession = (overrides: Partial<{ userEmail: string | null }> = {}) => ({
  id: MOCK_SESSION_ID,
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
  sentBy: "Harkirat",
  senderContext: "thought you'd be perfect",
  company: "Dodo Payments",
  role: "Senior DevRel",
  jobUrl: "https://linkedin.com/jobs/view/senior-devrel-dodo-payments",
  contactPerson: null,
  referralDone: false,
  referralNote: null,
  resumeDone: false,
  appliedAt: null,
  followUpDate: new Date(Date.now() + 7 * 86400000),
  status: "new",
  isArchived: false,
  archiveReason: null,
  archiveNote: null,
  isDemo: false,
  jobTrack: "devrel",
  snoozedUntil: null,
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
    orderBy: vi.fn().mockImplementation(() => {
      const result = resultsByCall[callIndex] ?? [];
      callIndex++;
      return Promise.resolve(result);
    }),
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

function aiTextResponse(content: string) {
  return { choices: [{ message: { content } }] };
}

describe("POST /api/jobs/create — valid flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["ANTHROPIC_API_KEY"] = "valid-test-key";
  });

  afterEach(() => {
    delete process.env["ANTHROPIC_API_KEY"];
  });

  it("uses preParsed metadata without calling the AI, saves job, and returns it as JSON", async () => {
    const session = makeSession();
    const job = makeJob();
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));
    mockDbUpdate.mockReturnValue(makeUpdateChain([session]));
    mockDbInsert.mockReturnValue(makeInsertChain([job]));

    const res = await request(app)
      .post("/api/jobs/create")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({
        rawInput: "https://linkedin.com/jobs/view/senior-devrel-dodo-payments",
        sentBy: "Harkirat",
        senderContext: "thought you'd be perfect",
        parsed: { company: "Dodo Payments", role: "Senior DevRel", contactPerson: null, jobTrack: "devrel" },
      });

    expect(res.status).toBe(200);
    expect(res.body.id).toBe("job-abc-123");
    expect(res.body.company).toBe("Dodo Payments");
    expect(res.body.status).toBe("new");
    expect(res.body.referralDone).toBe(false);
    expect(res.body.resumeDone).toBe(false);
    expect(res.body.appliedAt).toBe(null);
    expect(mockOpenAICreate).not.toHaveBeenCalled();
  });

  it("parses raw content via AI when no preParsed metadata is given", async () => {
    const session = makeSession();
    const job = makeJob({ company: "Stripe", role: "Software Engineer" });
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));
    mockDbUpdate.mockReturnValue(makeUpdateChain([session]));
    mockDbInsert.mockReturnValue(makeInsertChain([job]));

    mockOpenAICreate.mockResolvedValue(
      aiTextResponse(JSON.stringify({ company: "Stripe", role: "Software Engineer", contactPerson: null, jobTrack: "other" }))
    );

    const res = await request(app)
      .post("/api/jobs/create")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ rawInput: "Software Engineer role at Stripe, apply here: https://stripe.com/jobs/123" });

    expect(res.status).toBe(200);
    expect(res.body.company).toBe("Stripe");
    expect(mockOpenAICreate).toHaveBeenCalledTimes(1);
  });

  it("returns 400 when rawInput is missing or empty", async () => {
    const session = makeSession();
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));

    const res = await request(app)
      .post("/api/jobs/create")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/rawInput is required/i);
  });

  it("returns 500 with a clear error message when no API key is configured", async () => {
    delete process.env["ANTHROPIC_API_KEY"];
    const session = makeSession();
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));

    const res = await request(app)
      .post("/api/jobs/create")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ rawInput: "Some job posting text" });

    expect(res.status).toBe(500);
    expect(res.body.error).toMatch(/No AI API key configured/i);
  });

  it("returns 422 when AI cannot identify a company or role", async () => {
    const session = makeSession();
    mockDbSelect.mockReturnValue(makeSelectChain([[session]]));
    mockOpenAICreate.mockResolvedValue(aiTextResponse("not valid json at all"));

    const res = await request(app)
      .post("/api/jobs/create")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ rawInput: "totally ambiguous text with no company or role" });

    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/could not parse/i);
  });
});

describe("PATCH /api/jobs/:id — pipeline step updates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marking referralDone true awards points and derives status to in_progress", async () => {
    const session = makeSession();
    const existingJob = makeJob({ referralDone: false, resumeDone: false, status: "new" });
    const updatedJob = makeJob({ referralDone: true, status: "in_progress" });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ referralDone: true });

    expect(res.status).toBe(200);
    expect(res.body.referralDone).toBe(true);
    expect(res.body.status).toBe("in_progress");
    expect(updateChain.set).toHaveBeenCalledWith(
      expect.objectContaining({ referralDone: true, status: "in_progress" })
    );
  });

  it("marking applied true stamps appliedAt and sets status to applied", async () => {
    const session = makeSession();
    const existingJob = makeJob({ appliedAt: null, status: "in_progress", referralDone: true });
    const updatedJob = makeJob({ appliedAt: new Date(), status: "applied", referralDone: true });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ applied: true });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("applied");
    expect(updateChain.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: "applied" })
    );
    const setArg = updateChain.set.mock.calls[0][0];
    expect(setArg.appliedAt).toBeInstanceOf(Date);
  });

  it("un-applying clears appliedAt and falls back to in_progress when a step is done", async () => {
    const session = makeSession();
    const existingJob = makeJob({ appliedAt: new Date(), status: "applied", resumeDone: true });
    const updatedJob = makeJob({ appliedAt: null, status: "in_progress", resumeDone: true });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ applied: false });

    expect(res.status).toBe(200);
    expect(updateChain.set).toHaveBeenCalledWith(
      expect.objectContaining({ appliedAt: null, status: "in_progress" })
    );
  });

  it("an explicit status override takes precedence over derived status", async () => {
    const session = makeSession();
    const existingJob = makeJob({ status: "new" });
    const updatedJob = makeJob({ status: "passed" });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ status: "passed" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("passed");
    expect(updateChain.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: "passed" })
    );
  });

  it("dragging a card straight to Rejected stamps appliedAt if not already applied", async () => {
    const session = makeSession();
    const existingJob = makeJob({ appliedAt: null, status: "in_progress" });
    const updatedJob = makeJob({ appliedAt: new Date(), status: "rejected" });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ status: "rejected" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("rejected");
    const setArg = updateChain.set.mock.calls[0][0];
    expect(setArg.status).toBe("rejected");
    expect(setArg.appliedAt).toBeInstanceOf(Date);
  });

  it("dragging a card out of Rejected back to In Progress clears appliedAt", async () => {
    const session = makeSession();
    const existingJob = makeJob({ appliedAt: new Date(), status: "rejected" });
    const updatedJob = makeJob({ appliedAt: null, status: "in_progress" });

    mockDbSelect.mockReturnValue(makeSelectChain([[session], [existingJob]]));
    const updateChain = makeUpdateChain([updatedJob]);
    mockDbUpdate.mockReturnValue(updateChain);

    const res = await request(app)
      .patch(`/api/jobs/${existingJob.id}`)
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ status: "in_progress" });

    expect(res.status).toBe(200);
    expect(updateChain.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: "in_progress", appliedAt: null })
    );
  });

  it("returns 404 when job does not belong to the current session", async () => {
    const session = makeSession();
    mockDbSelect.mockReturnValue(makeSelectChain([[session], []]));

    const res = await request(app)
      .patch("/api/jobs/nonexistent-job-id")
      .set("Cookie", `nudge_session=${MOCK_SESSION_ID}`)
      .send({ applied: true });

    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/job not found/i);
  });
});
