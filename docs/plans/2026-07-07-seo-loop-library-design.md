# SEO Loop Library — design

**Date:** 2026-07-07
**Status:** initial draft (this PR)
**Scope:** a self-contained loop/goal library under `seo-loops/` + `.claude/commands/seo/`. Does not modify the existing SEO Machine pipeline (`apps/`, `packages/`).

## The goal

Run **end-to-end SEO operations for Growgami (growgami.com) as a loop that lives in Slack**: small, safe, scheduled agent jobs that each do one thing per round, log their state, and post to `#seo`. Instead of a human remembering to check answer-engine coverage, competitor posts, brand visibility, page quality, the brief backlog, and X trends, each becomes a scheduled worker that wakes on its cadence, does exactly one round, and hands drafts to a human to ship.

Two primitives:

- **Loop** — a scheduled job with five fixed parts: a schedule, one change per round, the same check every time, a state file it reads before every round, and a stop (hard round cap + explicit done/blocked). Every loop also carries a budget/routing note (cheap model routine, escalate on failure, hard cap) so an untended schedule can't run up a bill.
- **Goal** — a finish-line, not a schedule. The agent works until a judge confirms "done", and because the judge only sees the conversation, every done-condition must be provable by pasted evidence. See `.claude/commands/seo/goal-template.md`.

## The 6 loops

| # | Loop | Cadence | What the one-change-per-round is | The fixed check |
|---|------|---------|----------------------------------|-----------------|
| 1 | Answer-engine gap | weekly (Mon) | draft one page/answer that closes the top gap | % of fixed question set where growgami.com is cited |
| 2 | Programmatic-page quality gate | weekly (Tue) | fix one thin/duplicate pattern | # of templated pages failing a fixed rubric |
| 3 | Share-of-model brand watch | weekly (Wed) | log one SoM snapshot | % of "best [category]" questions naming Growgami |
| 4 | Competitor-content watch | weekly (Thu) | log one prioritised move | # new competitor articles + gap count |
| 5 | Content-brief backlog | weekly (Fri) | draft one fully-specified brief | backlog depth (ready-to-write briefs) |
| 6 | X content-idea miner | daily (08:00) | rank + draft one shortlist of proven angles | fixed engagement-ranked top-N from the watchlist |

Staggering the five weekly loops across Mon–Fri keeps `#seo` readable and spreads the (bounded) compute across the week; the X miner is the only daily loop because content angles go stale fast.

## The color / safety model

Every loop carries a safety color:

- 🟢 **green** — reads + writes only its own state files; safe to run unattended (loops #3, #4).
- 🟡 **yellow** — drafts something a human ships: a page, a PR, a brief, a Typefully draft (loops #1, #2, #5, #6).
- 🔴 **red** — money / production / outbound / customer-facing; never runs alone. **Nothing in this library is red.**

The color governs autonomy: greens finish their round alone; yellows always end at a draft awaiting human approval. No loop publishes to growgami.com, posts to X, or contacts a customer on its own.

## The Slack-routine runtime model

Each loop is a **scheduled Slack routine** in the team workspace. On each firing it:

1. wakes on its cadence line;
2. reads its state file (`seo-loops/state/<loop>.md`);
3. does one round — the single change + the identical check;
4. writes the result back to the state file;
5. posts a short result into `#seo` (score vs last round, what changed, links awaiting approval).

Drafts wait for approval; nothing outbound auto-fires. Budget/routing is enforced per round: the mechanical part runs on a cheap model (or, for loop #6, pure Node with no tokens), escalating to the flagship model only where the cheap model failed, all bounded by the loop's hard round cap.

## Tool-activation roadmap

Reachable **today** (creds injected / allowlisted): Twitter (twitterapi.io), Typefully, Notion, PostHog, plus WebSearch/WebFetch and the GitHub API.

Blocked today (need admin egress allowlist + keys), with the loop each unblocks:

| Tool | Host | Unblocks | Requirement |
|------|------|----------|-------------|
| Exa | `api.exa.ai` | #1 answer-engine gap | allowlist + key |
| Perplexity | `api.perplexity.ai` | #3 share-of-model | allowlist + key |
| DataForSEO | `api.dataforseo.com` | #4 competitor watch (keyword volumes) | allowlist + key; driven by the Python CLI at `growgami/growgami-seo` |
| Firecrawl | `api.firecrawl.dev` | #4 competitor watch (change-detected crawl) | allowlist + key |
| Google Search Console | reachable, 401 | #2 page quality, #5 brief backlog | Google Cloud **service account** + property access |

Each degraded loop's command file carries an explicit `ACTIVATE: wire <tool> once available` line describing the exact swap.

## Degraded vs live today

- **Live (loop #6, X content-idea miner):** fully wired to twitterapi.io (reads) and Typefully (drafts). Runnable now via `seo-loops/scripts/x-content-miner.mjs` — zero-dependency Node, built-in fetch, reads `seo-loops/config/watchlist.json`, writes `seo-loops/state/x-content-miner.md`. Validated end-to-end against the live twitterapi.io endpoint. Typefully drafting is gated on `TYPEFULLY_API_KEY` and skips gracefully when unset.
- **Degraded (loops #1–#5):** run on WebSearch/WebFetch (and, for #2/#5, direct repo/CMS inspection) as proxies for their ideal data APIs. They are useful today and become high-fidelity once the corresponding tool is activated. Each is clearly flagged degraded in its command file.

## Conventions followed

- **Command/skill format** (from `growgami/gscore-skill`): markdown with YAML frontmatter (`name`, `description`, `triggers`), paired with a low-dependency `.mjs` script and READMEs.
- **twitterapi.io access** (also from `gscore-skill`): the miner talks to `api.twitterapi.io`; the egress proxy injects credentials, with an optional `TWITTERAPI_IO_KEY` env for use outside the Growgami environment.
- **Dated design doc** (from `growgami/ai-seo-offer`): this file, `docs/plans/2026-07-07-seo-loop-library-design.md`.
- **No pipeline changes:** the library is additive — new top-level `seo-loops/` + `.claude/commands/seo/` only.

## Open questions / follow-ups

- Wire the five blocked tools + the GSC service account (see roadmap) to lift loops #1–#5 out of degraded mode.
- Decide the Notion database schema for the content-brief backlog sync (loop #5) — Notion is reachable now.
- Consider a PostHog-fed loop later (reachable now) for on-site behaviour signals feeding the brief backlog.
