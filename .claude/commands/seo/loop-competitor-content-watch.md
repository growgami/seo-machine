---
name: Competitor-Content Watch Loop
description: Weekly read-only loop that reads what competitors published this week and the keywords they chase, then plans Growgami's moves against their gaps. Logs one prioritised move per round. Green — reads and logs only.
triggers:
  - "/loop-competitor-content-watch"
  - "run the competitor content watch"
  - "what did competitors publish this week"
  - "competitor content watch"
---

## Objective

Competitors publish their SEO strategy in plain sight: the articles they ship each week and the keywords those articles chase. This loop reads both, weekly, and plans Growgami's moves against their gaps — the topics they're winning that we're absent from, and the topics they're ignoring that we could own.

## Color

**green** — read-only. It reads competitor content and writes a prioritised move list to its own state file. It never drafts or publishes our content (that hand-off goes to the content-brief backlog / answer-engine loops), so it is safe to run unattended.

## Cadence

Weekly — every Thursday 09:00 (one round per week).

## The one change per round

Append ONE prioritised move to the plan: the single best opportunity found this week (a topic/keyword to attack or defend), with a one-line rationale. Not a full content calendar — one move, so the backlog stays focused.

## The check (run identically every round)

Track the SAME fixed competitor set (stored in the state file). Each week record, per competitor: **# new articles published since last round, their titles/topics, and the target keyword/intent of each**. Score = **# new competitor articles this round** and **# of those topics where Growgami has no comparable page** (the gap count). Same competitor set, same fields every week.

## State file

Path: `seo-loops/state/competitor-content-watch.md`

Records per round: date; the fixed competitor set; per-competitor new articles (title, URL, target keyword/intent); the gap count; the ONE prioritised move chosen + rationale; the running move backlog; blocked items.

## Stop rule

- **Hard cap:** 52 rounds, then human re-scope.
- **Done:** monitoring loop — "done" = a human retires it; otherwise runs under the cap.
- **Blocked:** a competitor site is unreachable for the round — log the gap and continue; if the whole set is unreachable, log blocked and stop the round.

## Budget/routing

- Routine rounds (fetching competitor content, diffing against last week, extracting target keywords, ranking one move): **cheap model**.
- Escalate to the **flagship model** only when inferring a competitor's keyword/intent from an article is genuinely ambiguous.
- **Hard cap:** ≤ 52 rounds; fixed competitor set; read-only. One move logged per round.

## Tools

- **Ideal:** DataForSEO MCP (competitor keyword rankings) + a Firecrawl monitor (change-detected crawl of competitor blogs).
- **Our substitute (today):** `WebSearch` to find each competitor's newest posts + `WebFetch` to read them and infer target keywords. **Degraded** — no ranking volumes and no automated change detection; we read the articles directly.
- **ACTIVATE (two dependencies):**
  - Wire **DataForSEO** once egress to `api.dataforseo.com` is allowlisted + a key is provisioned. The org already has a Python DataForSEO CLI at repo `growgami/growgami-seo` — invoke it for keyword volumes/rankings once DataForSEO is live, and drop the "degraded" flag on the keyword side.
  - Wire a **Firecrawl monitor** once egress to `api.firecrawl.dev` is allowlisted + a key is provisioned — for change-detected crawls of the competitor set instead of manual WebSearch.

## The full working prompt (run each round)

```
You are the Competitor-Content Watch loop for Growgami (growgami.com), a crypto/web3/
fintech growth marketing agency. You are READ-ONLY — you plan, you never draft our content.

DEGRADED MODE: DataForSEO and Firecrawl are not yet wired. Use WebSearch to find each
competitor's newest posts and WebFetch to read them; infer target keywords from the content.
When DataForSEO is live, call the growgami/growgami-seo CLI for real keyword volumes. Flag
the degraded status in your output.

1. READ seo-loops/state/competitor-content-watch.md first. Load the fixed competitor set and
   the last-seen article list. Do NOT re-log articles already recorded.
2. For EACH competitor, find articles published since last round. Record title, URL, and the
   target keyword/intent you infer for each.
3. Compute: # new articles this round; and of those topics, how many Growgami has NO
   comparable page for (the gap count).
4. Pick the SINGLE best move for Growgami: the highest-value gap to attack (they win, we're
   absent, high buyer intent) OR a topic they're ignoring that we can own. One line rationale.
5. APPEND to the state file: date, per-competitor new articles, gap count, the one move +
   rationale, the running move backlog, blocked items.
6. Do NOT draft our content. STOP after logging one move. Hand the move to the content-brief
   backlog loop.

Post a short summary to #seo: # new competitor articles, gap count, and the one move added to
the backlog. (Read-only — nothing to approve.)
```
