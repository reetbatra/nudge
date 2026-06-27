import { db } from "@workspace/db";
import { jobsTable, sessionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const DEMO_SESSION_ID = "demo-session-nudge-001";

const DEMO_JOBS = [
  {
    id: "demo-job-001",
    rawInput: "https://linkedin.com/jobs/view/senior-devrel-dodo-payments",
    sourcePlatform: "linkedin",
    sentBy: "Harkirat",
    senderContext: "thought you'd be perfect for this",
    company: "Dodo Payments",
    role: "Senior DevRel Engineer",
    actionType: "refer",
    contactPerson: "Harkirat Singh",
    coldOutreach: `Subject: Senior DevRel Engineer @ Dodo Payments — Excited to Connect

Hi,

Harkirat Singh recently forwarded me this Senior DevRel Engineer role at Dodo Payments and thought I'd be a great fit. Having seen the product, I completely agree.

I've spent the last few years building developer communities, creating technical content, and bridging the gap between engineering and external developers. I'm drawn to Dodo Payments specifically because of your focus on emerging markets and your no-nonsense API-first approach.

I'd love a quick 20-minute call to learn more about the team and share how I can help grow the developer ecosystem. Happy to send over my portfolio or writing samples if useful.

Looking forward to connecting,
[Your Name]`,
    referralAsk: `Hey Harkirat, thanks so much for thinking of me for the DevRel role at Dodo Payments! I'm genuinely excited about it. Would you be up for a quick referral? I'll send you my resume and a short note you can forward to the hiring team — should take you 2 minutes max.`,
    resumeTodo: `• Highlight your developer community growth metrics (Discord members, GitHub stars, event attendees)
• Add a "Technical Writing" section linking to your top 3 blog posts or tutorials
• Emphasise any API documentation or SDK work you've shipped
• Update your header summary to specifically mention "DevRel" and "fintech"`,
    status: "new",
    isDemo: true,
  },
  {
    id: "demo-job-002",
    rawInput:
      "Check this out — Anthropic is hiring a Developer Experience Engineer. You'd kill it. https://anthropic.com/careers",
    sourcePlatform: "text",
    sentBy: "Priya",
    senderContext: "you'd kill it here",
    company: "Anthropic",
    role: "Developer Experience Engineer",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Developer Experience Engineer @ Anthropic — Application from [Your Name]

Hi Anthropic Team,

A close friend, Priya, pointed me to the Developer Experience Engineer role at Anthropic and I couldn't pass up the chance to reach out directly.

I'm deeply invested in making AI tools accessible and intuitive for developers. My background spans SDK design, developer onboarding flows, and technical writing — exactly the kind of work that makes or breaks developer adoption.

What draws me to Anthropic specifically is the rigorous approach to safety alongside building tools people actually use. I want to be part of a team that holds both of those values simultaneously.

I'd love to discuss how I can contribute. My portfolio is at [your-site].

Best,
[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Lead with your most impactful SDK or tooling project with concrete adoption numbers
• Add any open-source contributions to developer tooling projects
• Highlight cross-functional experience (working with PMs, designers, and engineers)
• Include any conference talks or workshops you've led for developers`,
    status: "in_progress",
    isDemo: true,
  },
  {
    id: "demo-job-003",
    rawInput: "Polygon is hiring Protocol Developer Relations. Check this",
    sourcePlatform: "twitter",
    sentBy: "0xSiddharth",
    senderContext: "your web3 experience is perfect",
    company: "Polygon",
    role: "Protocol Developer Relations",
    actionType: "connect",
    contactPerson: null,
    coldOutreach: `Subject: Protocol DevRel @ Polygon — Let's Connect

Hi,

0xSiddharth flagged the Protocol Developer Relations role at Polygon and I wanted to reach out directly before applying through the portal.

I've been building in the web3 space for the past two years — from running developer workshops on L2 scaling to writing technical guides on ZK rollups. Polygon's mission to scale Ethereum without compromising decentralisation is exactly where I want to be focusing my energy.

I'd love to hear what the team is prioritising for the next 12 months and share how my background maps to those goals.

Would a 15-minute call work?

[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Add a Web3/Blockchain section highlighting specific protocols and chains you've worked with
• List any smart contracts you've deployed or audited (include testnet/mainnet)
• Highlight Solidity, Hardhat, Foundry, or wagmi experience prominently
• Include links to any on-chain projects or ETHGlobal hackathon submissions`,
    status: "applied",
    isDemo: true,
  },
  {
    id: "demo-job-004",
    rawInput:
      "Coinbase has a Senior Software Engineer - Developer Platform opening. You should apply!",
    sourcePlatform: "text",
    sentBy: "Rahul",
    senderContext: "you should apply!",
    company: "Coinbase",
    role: "Senior Software Engineer - Developer Platform",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Senior SWE, Developer Platform @ Coinbase

Hi,

My friend Rahul suggested I reach out about the Senior Software Engineer - Developer Platform role at Coinbase.

I've spent five years building developer-facing infrastructure: APIs that serve millions of requests per day, SDKs used by thousands of developers, and internal platforms that cut engineering onboarding time in half. I gravitate toward problems at the intersection of reliability and developer experience.

Coinbase's scale and the infrastructure required to support it is genuinely exciting to me. I'd love to talk about what the team is building.

[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Quantify your infrastructure impact (RPS, uptime SLAs, latency improvements)
• Highlight distributed systems experience — add specific technologies (Kafka, gRPC, k8s)
• Add any public API or SDK design work with adoption metrics
• Include your strongest backend languages prominently (Go, TypeScript, Python, Rust)`,
    status: "following_up",
    isDemo: true,
  },
  {
    id: "demo-job-005",
    rawInput: "https://stripe.com/jobs/listing/developer-advocate-india",
    sourcePlatform: "linkedin",
    sentBy: "Aakash",
    senderContext: "this has your name on it",
    company: "Stripe",
    role: "Developer Advocate - India",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Developer Advocate - India @ Stripe

Hi,

Aakash forwarded the Developer Advocate - India role at Stripe and I knew I had to apply.

I've been an admirer of Stripe's API design philosophy for years — and I've built production apps on top of it. Turning that hands-on experience into developer education content, community building, and feedback loops back to the product team is exactly what I want to be doing.

I'm based in India and have deep familiarity with the local developer landscape — the communities, the events, the challenges. I'd bring that context from day one.

Open to a quick intro call whenever works.

[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Lead with your top developer content piece and its reach (views, shares, GitHub stars)
• List every developer community you're active in (Discord, Slack, meetups)
• Highlight any Stripe integration or fintech payment project you've shipped
• Add public speaking experience — conferences, webinars, internal tech talks`,
    status: "done",
    isDemo: true,
  },
];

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
        kitCount: 5,
        isSubscribed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    const existingJobs = await db
      .select({ id: jobsTable.id })
      .from(jobsTable)
      .where(eq(jobsTable.sessionId, DEMO_SESSION_ID));

    const expectedIds = new Set(DEMO_JOBS.map((j) => j.id));
    const existingIds = new Set(existingJobs.map((j) => j.id));

    const staleIds = existingJobs.filter((j) => !expectedIds.has(j.id)).map((j) => j.id);
    if (staleIds.length > 0) {
      const { inArray } = await import("drizzle-orm");
      await db.delete(jobsTable).where(inArray(jobsTable.id, staleIds));
      console.log(`[seed] Removed ${staleIds.length} stale demo jobs`);
      staleIds.forEach((id) => existingIds.delete(id));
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
      const followUpDate = new Date(createdAt.getTime() + 5 * 86400000);
      await db.insert(jobsTable).values({
        id: job.id,
        sessionId: DEMO_SESSION_ID,
        rawInput: job.rawInput,
        sourcePlatform: job.sourcePlatform,
        sentBy: job.sentBy,
        senderContext: job.senderContext,
        company: job.company,
        role: job.role,
        actionType: job.actionType,
        contactPerson: job.contactPerson ?? null,
        coldOutreach: job.coldOutreach,
        referralAsk: job.referralAsk ?? null,
        resumeTodo: job.resumeTodo,
        followUpDate,
        status: job.status,
        isDemo: job.isDemo,
        createdAt,
      });
    }

    console.log(`[seed] Inserted ${toInsert.length} demo jobs`);
  } catch (err) {
    console.error("[seed] Demo seed failed (non-fatal):", err);
  }
}
