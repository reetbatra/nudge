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
    coldOutreach: `Subject: Senior DevRel Engineer @ Dodo Payments. Excited to Connect

Hi,

Harkirat Singh recently forwarded me this Senior DevRel Engineer role at Dodo Payments and thought I'd be a great fit. Having seen the product, I completely agree.

I've spent the last few years building developer communities, creating technical content, and bridging the gap between engineering and external developers. I'm drawn to Dodo Payments specifically because of your focus on emerging markets and your no-nonsense API-first approach.

I'd love a quick 20-minute call to learn more about the team and share how I can help grow the developer ecosystem. Happy to send over my portfolio or writing samples if useful.

Looking forward to connecting,
[Your Name]`,
    referralAsk: `Hey Harkirat, thanks so much for thinking of me for the DevRel role at Dodo Payments! I'm genuinely excited about it. Would you be up for a quick referral? I'll send you my resume and a short note you can forward to the hiring team. Should take you 2 minutes max.`,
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
      "Check this out. Anthropic is hiring a Developer Experience Engineer. You'd kill it. https://anthropic.com/careers",
    sourcePlatform: "text",
    sentBy: "Priya",
    senderContext: "you'd kill it here",
    company: "Anthropic",
    role: "Developer Experience Engineer",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Developer Experience Engineer @ Anthropic. Application from [Your Name]

Hi Anthropic Team,

A close friend, Priya, pointed me to the Developer Experience Engineer role at Anthropic and I couldn't pass up the chance to reach out directly.

I'm deeply invested in making AI tools accessible and intuitive for developers. My background spans SDK design, developer onboarding flows, and technical writing. Exactly the kind of work that makes or breaks developer adoption.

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
    coldOutreach: `Subject: Protocol DevRel @ Polygon. Let's Connect

Hi,

0xSiddharth flagged the Protocol Developer Relations role at Polygon and I wanted to reach out directly before applying through the portal.

I've been building in the web3 space for the past two years. From running developer workshops on L2 scaling to writing technical guides on ZK rollups. Polygon's mission to scale Ethereum without compromising decentralisation is exactly where I want to be focusing my energy.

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
      "ZKX is hiring a Protocol Developer Advocate. You'd be insane for this role. Check it out!",
    sourcePlatform: "twitter",
    sentBy: "0xSiddharth",
    senderContext: "you'd be insane for this role",
    company: "ZKX",
    role: "Protocol Developer Advocate",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Protocol Developer Advocate @ ZKX. Let's Connect

Hi ZKX Team,

0xSiddharth flagged the Protocol Developer Advocate role and I couldn't not reach out.

I've been deep in the ZK space for two years. Running workshops on zero-knowledge proofs, writing technical breakdowns of STARK vs SNARK tradeoffs, and building on-chain on StarkNet. ZKX's bet on permissionless derivatives trading underpinned by ZK proofs is exactly the direction I believe the ecosystem needs to go.

I want to help developers understand and build on the ZKX protocol. Whether that's writing explainer docs, running hackathon workshops, or creating video breakdowns of the architecture, I'm ready to hit the ground running.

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

My friend Aakash sent me the Developer Experience Engineer role at Linear and honestly, it felt written for me.

I'm a power Linear user who has built internal tooling on top of the Linear API. The product has the best keyboard-first UX I've encountered in any SaaS, and I find myself evangelising it to every engineering team I work with.

Beyond personal use, I have two years of experience building developer SDKs, writing technical documentation that developers actually read, and running integration workshops. I want to work on tools that developers love. Linear is at the top of that list.

Happy to share a portfolio or hop on a call.

[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Lead with your Linear API integration project. Include what the integration does and why
• Add "Developer Tooling" as a skills section (REST APIs, webhooks, OAuth flows, SDKs)
• Highlight any documentation you've written that developers actively use (link it)
• Include keyboard-shortcut or productivity tooling projects as differentiators`,
    status: "done",
    isDemo: true,
  },
  {
    id: "demo-job-006",
    rawInput: "https://careers.coinbase.com/jobs/senior-software-engineer-developer-platform",
    sourcePlatform: "linkedin",
    sentBy: "Rohan",
    senderContext: "Coinbase dev platform team is growing fast. You should apply",
    company: "Coinbase",
    role: "Senior Software Engineer, Developer Platform",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Senior Software Engineer, Developer Platform @ Coinbase

Hi Coinbase Team,

Rohan forwarded me the Developer Platform role at Coinbase and I had to reach out directly. I've been building developer-facing infrastructure for the past four years. APIs, SDKs, CLI tools, and internal platforms that help engineers ship faster.

What excites me about Coinbase's Developer Platform is the scale. Supporting thousands of external developers building on Base while maintaining reliability and great DX is the exact challenge I want to take on next.

I'd love to discuss how my experience with platform engineering and API design maps to what the team is building. My portfolio and GitHub are linked below.

Looking forward,
[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Add a "Platform Engineering" section with specific metrics (API latency improvements, developer onboarding time reductions)
• Highlight any experience with blockchain developer tools or node infrastructure
• List contributions to internal developer platforms with adoption numbers
• Include any mentoring or tech lead experience on platform teams`,
    status: "new",
    isDemo: true,
  },
  {
    id: "demo-job-007",
    rawInput: "Notion is hiring a Developer Advocate. They want someone who can write AND code. That's literally you.",
    sourcePlatform: "text",
    sentBy: "Ananya",
    senderContext: "that's literally you",
    company: "Notion",
    role: "Developer Advocate",
    actionType: "refer",
    contactPerson: "Ananya Sharma",
    coldOutreach: `Subject: Developer Advocate @ Notion. Application from [Your Name]

Hi Notion Team,

Ananya Sharma pointed me to the Developer Advocate role at Notion and I couldn't be more excited. I've been a Notion power user for years. My entire content calendar, documentation workflow, and team wiki lives in it.

Beyond being a fan, I've spent the last three years straddling engineering and content: shipping SDK features by day, writing technical tutorials and running workshops by night. Notion's API and the developer community around it is growing fast, and I want to be part of that story.

I'd love to show you what I've built. Can we find 20 minutes?

Best,
[Your Name]`,
    referralAsk: `Hey Ananya! You were totally right. The Notion DevAdvocate role feels written for me. Would you mind putting in a referral? I can send over my resume + a quick blurb for the hiring manager. It'll take you literally 60 seconds. No pressure at all though!`,
    resumeTodo: `• Create a "Developer Advocacy & Content" section listing top 5 pieces with view/engagement stats
• Add Notion API projects you've built (even personal ones, link the templates)
• Highlight bilingual content skills if applicable (Hinglish/English developer content)
• Include any community metrics: newsletter subscribers, YouTube views, workshop attendees`,
    status: "in_progress",
    isDemo: true,
  },
  {
    id: "demo-job-008",
    rawInput: "Stripe is looking for a Technical Writer for their developer docs. You should absolutely apply.",
    sourcePlatform: "text",
    sentBy: "Vikram",
    senderContext: "you should absolutely apply",
    company: "Stripe",
    role: "Technical Writer, Developer Docs",
    actionType: "apply",
    contactPerson: null,
    coldOutreach: `Subject: Technical Writer, Developer Docs @ Stripe

Hi Stripe Docs Team,

Vikram sent me the Technical Writer role on your Developer Docs team and I immediately knew I had to apply. Stripe's documentation is the gold standard for developer-facing content. Clear, comprehensive, and genuinely helpful. That's the bar I hold myself to.

I've spent the last four years writing technical documentation that developers actually use: API references, integration guides, SDK docs, and migration playbooks. My work has directly reduced support tickets and shortened developer onboarding time at two startups.

I'd love to contribute to the docs that millions of developers rely on. Happy to share writing samples or discuss how I approach docs-as-product.

Best,
[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Portfolio-first: create a docs portfolio with 3-5 pieces showing range (API ref, guide, tutorial, migration doc)
• Add quantitative impact: "Reduced integration time from 3 days to 4 hours" or "Cut support tickets by 40%"
• Highlight tools used: Swagger/OpenAPI, ReadMe, GitBook, Docusaurus, or custom docs platforms
• Include any experience with developer feedback loops (surveys, analytics, user interviews)`,
    status: "new",
    isDemo: true,
  },
  {
    id: "demo-job-009",
    rawInput: "Supabase is hiring a Developer Experience Lead. Remote-first, great team, you'd love it.",
    sourcePlatform: "twitter",
    sentBy: "Siddharth",
    senderContext: "you'd love it",
    company: "Supabase",
    role: "Developer Experience Lead",
    actionType: "connect",
    contactPerson: null,
    coldOutreach: `Subject: Developer Experience Lead @ Supabase. Let's Connect

Hi Supabase Team,

Siddharth flagged the DevEx Lead role at Supabase and it immediately caught my attention. I've been following Supabase since the early days. The "open-source Firebase alternative" positioning, the community-first approach, and the relentless focus on developer happiness.

I've led DevEx initiatives at two companies: built CLI tooling that reduced setup time by 80%, created onboarding flows that improved week-1 retention, and established feedback loops between developers and product teams.

Supabase's commitment to open source and community-driven growth is exactly the environment where I want to lead DevEx. Would love to connect and share what I've learned.

Best,
[Your Name]`,
    referralAsk: null,
    resumeTodo: `• Lead with DevEx leadership: teams managed, initiatives led, metrics improved (adoption, NPS, time-to-first-value)
• Highlight open-source contributions with stars/forks/usage stats
• Add PostgreSQL expertise prominently. Extensions, Row Level Security, realtime subscriptions
• Include any experience with community-led growth (Discord, GitHub Discussions, conferences)`,
    status: "following_up",
    isDemo: true,
  },
  {
    id: "demo-job-010",
    rawInput: "Vercel is looking for a Solutions Engineer. You know Next.js inside out. This is perfect.",
    sourcePlatform: "text",
    sentBy: "Neha",
    senderContext: "this is perfect",
    company: "Vercel",
    role: "Solutions Engineer",
    actionType: "refer",
    contactPerson: "Neha Gupta",
    coldOutreach: `Subject: Solutions Engineer @ Vercel. Application from [Your Name]

Hi Vercel Team,

Neha Gupta sent me the Solutions Engineer role and honestly, this feels like the perfect next step. I've been building with Next.js since the v9 days, deployed dozens of projects on Vercel, and helped multiple teams migrate to the platform.

What I love about Solutions Engineering is the mix of deep technical knowledge and customer-facing problem solving. I've spent the last three years doing exactly that: helping engineering teams adopt new tools, debug complex deployments, and optimise performance.

I want to do that at the platform level. Helping the best engineering teams in the world ship faster with Vercel. Can we talk?

Best,
[Your Name]`,
    referralAsk: `Hey Neha! The Vercel Solutions Engineer role is exactly what I'm looking for. Would you be open to referring me? I can send over my resume + a short note about why I'm a fit. It'll take 2 minutes max. Really appreciate it!`,
    resumeTodo: `• "Solutions Engineering" section with specific outcomes: migrations led, performance gains achieved, customer satisfaction scores
• Add a "Next.js & Vercel" skills cluster: ISR, Edge Functions, middleware, analytics, CLI
• Include any customer-facing or pre-sales experience (even internal stakeholders count)
• Highlight teaching/mentoring: workshops given, documentation written, Stack Overflow answers`,
    status: "applied",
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
        kitCount: 10,
        isSubscribed: false,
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

    const expectedIds = new Set(DEMO_JOBS.map((j: typeof DEMO_JOBS[number]) => j.id));
    const existingIds = new Set(existingJobs.map((j: typeof existingJobs[number]) => j.id));

    const staleIds = existingJobs.filter((j: typeof existingJobs[number]) => !expectedIds.has(j.id)).map((j: typeof existingJobs[number]) => j.id);
    if (staleIds.length > 0) {
      const { inArray } = await import("drizzle-orm");
      await db.delete(jobsTable).where(inArray(jobsTable.id, staleIds));
      console.log(`[seed] Removed ${staleIds.length} stale demo jobs`);
      staleIds.forEach((id: string) => existingIds.delete(id));
    }

    const hasAllExpected = DEMO_JOBS.every((j: typeof DEMO_JOBS[number]) => existingIds.has(j.id));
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
