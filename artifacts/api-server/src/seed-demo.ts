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
      "ZKX is hiring a Protocol Developer Advocate — you'd be insane for this role. Check it out!",
    sourcePlatform: "twitter",
    sentBy: "0xSiddharth",
    senderContext: "you'd be insane for this role",
    company: "ZKX",
    role: "Protocol Developer Advocate",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Protocol Developer Advocate @ ZKX — Let's Connect

Hi ZKX Team,

0xSiddharth flagged the Protocol Developer Advocate role and I couldn't not reach out.

I've been deep in the ZK space for two years — running workshops on zero-knowledge proofs, writing technical breakdowns of STARK vs SNARK tradeoffs, and building on-chain on StarkNet. ZKX's bet on permissionless derivatives trading underpinned by ZK proofs is exactly the direction I believe the ecosystem needs to go.

I want to help developers understand and build on the ZKX protocol. Whether that's writing explainer docs, running hackathon workshops, or creating video breakdowns of the architecture — I'm ready to hit the ground running.

Would love 15 minutes to connect.

[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Add a dedicated ZK/Web3 section listing specific protocols (StarkNet, zkSync, Polygon zkEVM)
• Highlight any zero-knowledge proof implementations or audit reviews
• Link to your most technical on-chain project with a brief architecture note
• List any hackathon wins or grants received from Ethereum Foundation / Protocol Labs`,
    status: "following_up",
    isDemo: true,
  },
  {
    id: "demo-job-005",
    rawInput:
      "Linear is looking for a Developer Experience Engineer. This is literally made for you tbh",
    sourcePlatform: "text",
    sentBy: "Aakash",
    senderContext: "this is literally made for you tbh",
    company: "Linear",
    role: "Developer Experience Engineer",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Developer Experience Engineer @ Linear

Hi,

My friend Aakash sent me the Developer Experience Engineer role at Linear and honestly — it felt written for me.

I'm a power Linear user who has built internal tooling on top of the Linear API. The product has the best keyboard-first UX I've encountered in any SaaS, and I find myself evangelising it to every engineering team I work with.

Beyond personal use, I have two years of experience building developer SDKs, writing technical documentation that developers actually read, and running integration workshops. I want to work on tools that developers love — and Linear is at the top of that list.

Happy to share a portfolio or hop on a call.

[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Lead with your Linear API integration project — include what the integration does and why
• Add "Developer Tooling" as a skills section (REST APIs, webhooks, OAuth flows, SDKs)
• Highlight any documentation you've written that developers actively use (link it)
• Include keyboard-shortcut or productivity tooling projects as differentiators`,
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
