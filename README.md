# Nudge

A privacy-first job search assistant for people who struggle to act on opportunities. Drop in a job link or screenshot — Nudge generates a personalized cold email, referral ask, and resume checklist in seconds. No account required. Your board lives in your browser.

**Live at [nudge.reetbatra.com](https://nudge.reetbatra.com)**

---

## What it does

1. **Dump** — paste a job URL, WhatsApp screenshot, or raw text from anyone who forwarded you a role
2. **Activate** — AI generates a cold outreach email, referral ask, and a targeted resume checklist
3. **Track** — a Kanban board (New → Outreach → Applied → Done) keeps every opportunity in view
4. **Today** — one prioritized nudge per day so you always know what to work on next

Progress is tied to a browser cookie — no sign-up, no email, nothing stored against your identity.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19 + Vite 7 + Tailwind CSS v4 |
| Backend | Express 5 (Node.js 20) |
| Database | PostgreSQL via [Neon](https://neon.tech) + Drizzle ORM |
| AI | [Z.ai](https://z.ai) / Anthropic Claude (OpenAI-compatible SDK) |
| Payments | [DodoPayments](https://dodopayments.com) |
| Deployment | Vercel (frontend static + API serverless) |

Monorepo managed with pnpm workspaces.

## Local development

**Prerequisites:** Node.js 20+, pnpm

```bash
# Install
pnpm install

# Set up env (fill in the blanks)
cp .env.example .env

# Start API server (port 5000)
pnpm --filter @workspace/api-server run dev

# Start frontend (port from .env)
pnpm --filter @workspace/nudge run dev
```

## Environment variables

| Variable | Description |
|----------|-------------|
| `PORT` | API server port (default `5000`) |
| `BASE_PATH` | Vite base URL (default `/`) |
| `DATABASE_URL` | Neon Postgres connection string |
| `Z_AI_API_KEY` | Z.ai API key for AI generation |
| `DODO_PRODUCT_ID` | DodoPayments product ID for subscriptions |
| `LOG_LEVEL` | Pino log level (default `info`) |

> Set either `Z_AI_API_KEY` or `ANTHROPIC_API_KEY` — if both are set, Anthropic takes priority.

## Useful commands

```bash
pnpm run typecheck                          # Full TypeScript check across all packages
pnpm run build                              # Typecheck + build all packages
pnpm --filter @workspace/db run push        # Push DB schema changes (dev only)
```

## Architecture

```
/
├── api/                    # Vercel serverless entry point
├── artifacts/
│   ├── api-server/         # Express API (jobs, sessions, subscriptions)
│   └── nudge/              # React frontend
└── lib/
    ├── api-client-react/   # Auto-generated React Query hooks
    ├── api-spec/           # OpenAPI spec (source of truth)
    ├── api-zod/            # Auto-generated Zod schemas
    └── db/                 # Drizzle schema + migrations
```

---

Built by [Reet Batra](https://reetbatra.com)
