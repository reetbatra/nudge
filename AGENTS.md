# Nudge

A single-user personal tool, not a SaaS product. Built for one person (Reet) to survive
job search with ADHD. Not built for signups. There is no login gate — the deployed URL
is open to anyone who has it (access-key gate removed 2026-08-05, see below).

## Mission

The failure mode this app exists to fix: *"I see many jobs, apply to none, and forget
about all of them."* Every feature decision should be judged against whether it helps
with task initiation, follow-through, or not forgetting — not against "would other users
want this."

## Guardrails

- **No monetization, subscriptions, or paywalls.** There is one user. Payment gating
  (Dodo Payments) has been added and removed from this codebase multiple times — don't
  re-add it. If usage costs ever become a real problem, solve it with rate limiting, not
  a checkout flow.
- **No multi-tenant machinery.** No public sharing pages, no accounts, no invite flows.
  If a feature needs "other people to see this," it's out of scope.
- **Momentum points are cumulative-only, never decrease.** Streaks and daily-reset
  counters punish gaps and create shame spirals for ADHD users. A number that only goes
  up keeps the reward loop positive. See `MOMENTUM_POINTS` in `jobs.ts`.
- **No guilt-inducing copy or flows.** "Snooze" and "Pass" exist specifically so the
  user can decline or defer without friction or judgment — keep that tone in any new
  copy.
- **`/` (home) is Today, not Dump.** Opening the app should show the one thing to do
  today, not invite adding more input. Dumping new jobs is the easy/comfortable part;
  the app's job is to pull the user toward follow-through, so the front door shouldn't
  be an easy escape hatch into "add more" procrastination.
- **One job, one action, at a time.** The Today page intentionally shows a single card.
  Resist turning it into a list or dashboard.
- **Never delete a job's history — archive it.** `isArchived` hides a job from Board/Today
  without erasing it. `/jobs/archive-search` (Board page) bulk-archives everything to give
  a clean slate for a new search, so the tool survives across multiple job searches over
  time rather than assuming there's only ever one.
- **Reads that get called from multiple places must stay side-effect-free.** `GET
  /session` is fetched by several components and refetched on window focus — it used to
  also advance `lastSeenAt`, which meant whichever caller landed first silently consumed
  the "days since last visit" gap before anyone saw it. The fix: reads compute from stored
  state without mutating it; `POST /session/acknowledge-visit` is the one place that
  advances the timestamp, fired once per app load from `App.tsx`. Don't fold a write back
  into a read that has more than one caller.
- **No AI-generated outreach emails, referral asks, or resume content.** Nudge used to
  auto-write a cold-outreach email and a resume to-do list per job (`coldOutreach`,
  `resumeTodo`, `referralAsk` — removed 2026-08-01). That framing assumed jobs arrived
  forwarded by a friend; it doesn't fit self-sourced job-hunting, and generated content
  the user didn't ask for. The app is a tracker, not a writer: each job has three
  independent steps — `referralDone`, `resumeDone`, `appliedAt` — the user marks done
  themselves. Don't re-add generated-content fields without being asked.
- **No AI parsing anywhere in the app (removed 2026-08-03).** Adding a job used to paste
  a link/text/screenshot through a third-party AI router (Bynara) to auto-extract
  company/role/track. That router silently ran out of credits and broke job creation
  entirely with an unhelpful error — a fragile dependency for the app's core action. Add
  Job is now a plain manual form (company, role, optional link) via `POST
  /jobs/quick-create`. Don't re-add AI-based parsing/inference to the add-job flow.
- **No login/access-key gate (removed 2026-08-05).** The app used to require
  `NUDGE_ACCESS_KEY` — a passphrase cookie checked by `requireAccessKey` middleware and an
  `AccessGate` component wrapping the whole SPA — before anything loaded. Reet asked for it
  to be removed after repeated trouble unlocking it. The deployed URL is now open to
  anyone who has it; there is no auth layer at all. Don't re-add a login/passphrase gate
  without being asked — if usage/abuse ever becomes a real problem, that's a rate-limiting
  problem, not an auth problem (see the no-paywall guardrail above).

## Architecture pointers

See `README.md` for stack, local dev, and env vars. Full flow: Dump (manual form: company/
role/link) → JobDetail (`/job/:id`, 3-step referral/resume/apply checklist) → Board
(Kanban by step completion) / Today (single daily nudge on the next incomplete step) →
push notification brings the user back the next day.

## Tooling

- pnpm workspace — the preinstall hook blocks npm/yarn. `pnpm build` runs typecheck + all workspace builds.
