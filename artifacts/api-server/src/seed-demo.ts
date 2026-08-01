import { db } from "@workspace/db";
import { jobsTable, sessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const DEMO_SESSION_ID = "demo-session-nudge-001";

const DEMO_JOBS = [
  {
    id: "demo-job-001",
    jobUrl: "https://dodopayments.com/careers/senior-devrel-engineer",
    company: "Dodo Payments",
    role: "Senior DevRel Engineer",
    jobTrack: "devrel",
    contactPerson: "Harkirat Singh",
    referralDone: false,
    referralNote: null,
    resumeDone: false,
    appliedAt: null,
    status: "new",
  },
  {
    id: "demo-job-002",
    jobUrl: "https://anthropic.com/careers/developer-experience-engineer",
    company: "Anthropic",
    role: "Developer Experience Engineer",
    jobTrack: "devrel",
    contactPerson: null,
    referralDone: false,
    referralNote: null,
    resumeDone: true,
    appliedAt: null,
    status: "in_progress",
  },
  {
    id: "demo-job-003",
    jobUrl: "https://polygon.technology/careers/protocol-developer-relations",
    company: "Polygon",
    role: "Protocol Developer Relations",
    jobTrack: "devrel",
    contactPerson: null,
    referralDone: true,
    referralNote: "Asked 0xSiddharth for an intro",
    resumeDone: true,
    appliedAt: "applied",
    status: "applied",
  },
  {
    id: "demo-job-004",
    jobUrl: "https://zkx.fi/careers/protocol-developer-advocate",
    company: "ZKX",
    role: "Protocol Developer Advocate",
    jobTrack: "devrel",
    contactPerson: null,
    referralDone: true,
    referralNote: null,
    resumeDone: false,
    appliedAt: null,
    status: "in_progress",
  },
  {
    id: "demo-job-005",
    jobUrl: "https://linear.app/careers/developer-experience-engineer",
    company: "Linear",
    role: "Developer Experience Engineer",
    jobTrack: "other",
    contactPerson: null,
    referralDone: false,
    referralNote: null,
    resumeDone: true,
    appliedAt: "applied",
    status: "applied",
  },
  {
    id: "demo-job-006",
    jobUrl: "https://careers.coinbase.com/jobs/senior-software-engineer-developer-platform",
    company: "Coinbase",
    role: "Senior Software Engineer, Developer Platform",
    jobTrack: "fde",
    contactPerson: null,
    referralDone: false,
    referralNote: null,
    resumeDone: false,
    appliedAt: null,
    status: "new",
  },
  {
    id: "demo-job-007",
    jobUrl: "https://notion.so/careers/developer-advocate",
    company: "Notion",
    role: "Developer Advocate",
    jobTrack: "devrel",
    contactPerson: "Ananya Sharma",
    referralDone: true,
    referralNote: "Ananya said yes, sending resume tonight",
    resumeDone: true,
    appliedAt: null,
    status: "in_progress",
  },
  {
    id: "demo-job-008",
    jobUrl: "https://stripe.com/jobs/technical-writer-developer-docs",
    company: "Stripe",
    role: "Technical Writer, Developer Docs",
    jobTrack: "other",
    contactPerson: null,
    referralDone: false,
    referralNote: null,
    resumeDone: false,
    appliedAt: null,
    status: "new",
  },
  {
    id: "demo-job-009",
    jobUrl: "https://supabase.com/careers/developer-experience-lead",
    company: "Supabase",
    role: "Developer Experience Lead",
    jobTrack: "other",
    contactPerson: null,
    referralDone: false,
    referralNote: null,
    resumeDone: true,
    appliedAt: null,
    status: "in_progress",
  },
  {
    id: "demo-job-010",
    jobUrl: "https://vercel.com/careers/solutions-engineer",
    company: "Vercel",
    role: "Solutions Engineer",
    jobTrack: "fde",
    contactPerson: "Neha Gupta",
    referralDone: true,
    referralNote: null,
    resumeDone: true,
    appliedAt: "applied",
    status: "applied",
  },
] as const;

export async function seedDemoData() {
  try {
    const existingSession = await db
      .select({ id: sessionsTable.id })
      .from(sessionsTable)
      .where(eq(sessionsTable.id, DEMO_SESSION_ID))
      .limit(1);

    if (existingSession.length === 0) {
      await db.insert(sessionsTable).values({
        id: DEMO_SESSION_ID,
        kitCount: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } else {
      await db.update(sessionsTable)
        .set({ kitCount: 10, updatedAt: new Date() })
        .where(eq(sessionsTable.id, DEMO_SESSION_ID));
    }

    const existingJobs = await db
      .select({ id: jobsTable.id })
      .from(jobsTable)
      .where(eq(jobsTable.sessionId, DEMO_SESSION_ID));

    const expectedIds = new Set<string>(DEMO_JOBS.map((j) => j.id));
    const existingIds = new Set(existingJobs.map((j: typeof existingJobs[number]) => j.id));

    const staleIds = existingJobs.filter((j: typeof existingJobs[number]) => !expectedIds.has(j.id)).map((j: typeof existingJobs[number]) => j.id);
    if (staleIds.length > 0) {
      const { inArray } = await import("drizzle-orm");
      await db.delete(jobsTable).where(inArray(jobsTable.id, staleIds));
      console.log(`[seed] Removed ${staleIds.length} stale demo jobs`);
      staleIds.forEach((id: string) => existingIds.delete(id));
    }

    const hasAllExpected = DEMO_JOBS.every((j) => existingIds.has(j.id));
    if (hasAllExpected) {
      console.log("[seed] Demo data already up-to-date");
      return;
    }

    const toInsert = DEMO_JOBS.filter((j) => !existingIds.has(j.id));
    if (toInsert.length === 0) return;

    const now = new Date();
    for (let i = 0; i < toInsert.length; i++) {
      const job = toInsert[i];
      const createdAt = new Date(now.getTime() - (toInsert.length - i) * 3600000);
      const appliedAt = job.appliedAt ? new Date(createdAt.getTime() + 2 * 3600000) : null;
      const followUpDate = new Date((appliedAt ?? createdAt).getTime() + 7 * 86400000);
      await db.insert(jobsTable).values({
        id: job.id,
        sessionId: DEMO_SESSION_ID,
        jobUrl: job.jobUrl,
        company: job.company,
        role: job.role,
        jobTrack: job.jobTrack,
        contactPerson: job.contactPerson,
        referralDone: job.referralDone,
        referralNote: job.referralNote,
        resumeDone: job.resumeDone,
        appliedAt,
        followUpDate,
        status: job.status,
        isDemo: true,
        createdAt,
      });
    }

    console.log(`[seed] Inserted ${toInsert.length} demo jobs`);
  } catch (err) {
    console.error("[seed] Demo seed failed (non-fatal):", err);
  }
}
