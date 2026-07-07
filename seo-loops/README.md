# SEO Loop Library

End-to-end SEO operations for **Growgami** (growgami.com), run as a set of small, safe, scheduled agent jobs. Each job is a **loop** (a scheduled worker that does one thing per round) or a **goal** (a finish-line task). The library is self-contained under `seo-loops/` plus the `/loop` and `/goal` command definitions in `.claude/commands/seo/`. It does **not** touch the existing SEO Machine pipeline (`apps/`, `packages/`).

## What is a loop?

A loop is a scheduled agent job with **five fixed parts**, always:

1. **A schedule** — when it wakes up (the cadence line).
2. **One change per round** — it fixes the single most important thing it found, never everything at once.
3. **The same check every time** — so this week's score is comparable to last week's.
4. **A state file** — a markdown log (`seo-loops/state/<loop>.md`) where it writes what it did and what's queued; it reads this before every round so it never redoes finished work.
5. **A stop** — a hard cap on rounds plus explicit definitions of what "done" and "blocked" look like.

Plus, baked into every loop: a **budget/routing note** — routine rounds run on a cheap model, escalate to the flagship model only where the cheap one failed, and a hard stop so an untended schedule can't run up a bill.

## What is a goal?

A goal is a **finish-line, not a schedule**: you describe what "done" looks like and the agent works until a judge confirms the line is crossed. Because **the judge only sees the conversation**, every "done" condition must be **provable by pasted evidence** (e.g. "done when the full green test run is PASTED here", not "done when tests pass"). Every goal ends: paste the proof, and if you can't, paste the failures and stop. See `.claude/commands/seo/goal-template.md`.

## The color (safety) system

Every loop carries a color:

- 🟢 **green** — safe to run alone: only reads things and writes to its own state files.
- 🟡 **yellow** — it drafts, a human approves: replies, page edits, PRs, anything a human ships.
- 🔴 **red** — never runs alone: money, production, outbound messages, or anything a customer sees.

Nothing in this library is red. Greens run unattended; yellows draft and wait for approval.

## How each loop runs "in a loop that lives in Slack"

Each loop is a **scheduled Slack routine** in the team's workspace:

1. It **wakes on its cadence** (e.g. Monday 09:00).
2. It **reads its state file**, then does **one round**: the single change, the identical check.
3. It **writes the result back to its state file**.
4. It **posts the result into the `#seo` channel** — the check score vs last round, what changed, and links to anything awaiting approval.
5. **Drafts wait for approval; nothing outbound auto-fires.** Green loops just log. Yellow loops leave a draft (a PR, a Typefully draft, a brief) and a human clicks ship. No loop publishes to growgami.com, posts to X, or sends anything to a customer on its own.

The budget/routing note in each loop means the scheduled worker uses a cheap model for the mechanical round and only escalates on failure — so an unattended schedule stays cheap and bounded by the hard cap.

## The 6 loops

| # | Loop | Command | Color | Reachable today |
|---|------|---------|-------|-----------------|
| 1 | Answer-engine gap | `/loop-answer-engine-gap` | 🟡 yellow | **Degraded** — WebSearch fallback (ideal: Exa) |
| 2 | Programmatic-page quality gate | `/loop-page-quality-gate` | 🟡 yellow | **Degraded** — repo/CMS inspection + WebSearch (ideal: Google Search Console) |
| 3 | Share-of-model brand watch | `/loop-share-of-model` | 🟢 green | **Degraded** — WebSearch fallback (ideal: Perplexity) |
| 4 | Competitor-content watch | `/loop-competitor-content-watch` | 🟢 green | **Degraded** — WebSearch + WebFetch (ideal: DataForSEO + Firecrawl) |
| 5 | Content-brief backlog | `/loop-content-brief-backlog` | 🟡 yellow | **Degraded** — WebSearch + gaps (ideal: Google Search Console; optional Notion sync, reachable now) |
| 6 | X content-idea miner | `/loop-x-content-miner` | 🟡 yellow | **✅ Live** — twitterapi.io + Typefully both reachable |

Plus `/goal-template` — the reusable finish-line template with the pasted-proof done-condition contract.

## Live vs degraded today

Reachable from our environment **now** (creds injected / allowlisted): **Twitter via twitterapi.io, Typefully, Notion, PostHog**, plus general WebSearch/WebFetch and the GitHub API. Only loop #6 depends solely on reachable tools, so it is fully wired. The rest run on WebSearch/WebFetch fallbacks and are clearly flagged **degraded: wire real tool X when activated** in their command files.

## Activation dependencies (to reach full power)

| Blocked tool | Used by | What's needed |
|--------------|---------|---------------|
| **Exa** (`api.exa.ai`) | #1 answer-engine gap | egress allowlist + API key |
| **Google Search Console** | #2 page quality, #5 brief backlog | Google Cloud **service account** + property access (GSC is network-reachable today but returns 401 — no creds) |
| **Perplexity** (`api.perplexity.ai`) | #3 share-of-model | egress allowlist + API key |
| **DataForSEO** (`api.dataforseo.com`) | #4 competitor watch | egress allowlist + API key (org has a Python CLI at `growgami/growgami-seo` to drive it) |
| **Firecrawl** (`api.firecrawl.dev`) | #4 competitor watch | egress allowlist + API key |

Once a tool is activated, swap the fallback calls in that loop's command file for the real tool and remove the `ACTIVATE:` / degraded flag.

## Layout

```
seo-loops/
  README.md                  ← this file
  config/
    watchlist.json           ← X accounts for the content miner (editable placeholders)
  scripts/
    x-content-miner.mjs      ← zero-dep Node; live twitterapi.io + Typefully
  state/
    README.md                ← state-file format + a filled example
    .gitkeep / .gitignore    ← state logs are runtime output, git-ignored
.claude/commands/seo/
    loop-answer-engine-gap.md
    loop-page-quality-gate.md
    loop-share-of-model.md
    loop-competitor-content-watch.md
    loop-content-brief-backlog.md
    loop-x-content-miner.md
    goal-template.md
docs/plans/
    2026-07-07-seo-loop-library-design.md
```

## Running the one live loop right now

```bash
node seo-loops/scripts/x-content-miner.mjs           # fetch + rank + write state
node seo-loops/scripts/x-content-miner.mjs --draft   # also create Typefully drafts (needs TYPEFULLY_API_KEY)
```

twitterapi.io credentials are injected by the egress proxy in the Growgami environment (no key in code). Typefully drafting needs `TYPEFULLY_API_KEY`; without it the script skips drafting gracefully and still writes the state file.
