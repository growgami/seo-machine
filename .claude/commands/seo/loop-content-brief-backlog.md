---
name: Content-Brief Backlog Loop
description: Weekly loop that keeps the writing pipeline stocked by mining and drafting ONE fully-specified content brief per round from Growgami's own traffic, questions, and content gaps. Yellow — drafts briefs; a human approves before they enter the pipeline.
triggers:
  - "/loop-content-brief-backlog"
  - "run the content brief backlog"
  - "stock the brief backlog"
  - "write a content brief"
---

## Objective

The writing pipeline dies at the blank page. This loop keeps a backlog of fully-specified content briefs so the SEO Machine always has a next thing to write. Each round it mines the best opportunity and drafts exactly **one** complete brief.

## Color

**yellow** — it drafts briefs; a human approves each before it enters the writing pipeline. It does not write or publish articles.

## Cadence

Weekly — every Friday 09:00 (one round per week).

## The one change per round

Draft ONE fully-specified brief and add it to the backlog. A complete brief = target keyword/question, search intent, target URL/slug, the angle/thesis, must-cover subtopics, internal links, the "answer in 2 sentences" for answer-engine capture, and the success metric. One brief per round keeps quality high.

## The check (run identically every round)

Measure the SAME way each week: **backlog depth = # of approved, ready-to-write briefs waiting**, and **# of unfilled high-value opportunities** (from traffic/questions/gaps) still unbriefed. Score = backlog depth. Target: keep depth ≥ a floor (default 6) so writers never stall.

## State file

Path: `seo-loops/state/content-brief-backlog.md`

Records per round: date; backlog depth (the check score); the source signals reviewed this round (queries, presale questions, competitor gaps); the ONE brief drafted (full spec inline); the queued opportunity list; blocked items. Optionally mirror approved briefs to Notion (Notion IS reachable) — note the Notion page/DB id here when synced.

## Stop rule

- **Hard cap:** 26 rounds, then human re-scope.
- **Done:** backlog depth ≥ floor AND no unfilled high-value opportunity remains for two consecutive rounds.
- **Blocked:** the best opportunity needs a positioning/claim decision, or a data source we can't reach — log it and stop the round.

## Budget/routing

- Routine rounds (mining signals, ranking opportunities, checking backlog depth): **cheap model**.
- Escalate to the **flagship model** only to author the one brief, and only if the cheap draft fails review.
- **Hard cap:** one brief escalation per round; ≤ 26 rounds. No article writing, no publishing.

## Tools

- **Ideal:** Google Search Console MCP (mine real queries growgami.com already ranks for on page 2, and the questions driving impressions).
- **Our substitute (today):** mine briefs from `WebSearch` query data, Growgami's own content gaps (read the repo/site), and presale/sales questions supplied by the team. Store briefs in the state file. **Degraded** — no real GSC query/impression data; we approximate demand from WebSearch.
- **ACTIVATE:** wire **Google Search Console MCP** once a Google Cloud service account + property access is provisioned; mine real page-2 queries and impression data, and drop the "degraded" flag.
- **Optional integration (reachable now):** sync approved briefs to **Notion** (`api.notion.com` is reachable) so writers pick them up in their workspace.

## The full working prompt (run each round)

```
You are the Content-Brief Backlog loop for Growgami (growgami.com), a crypto/web3/fintech
growth marketing agency.

DEGRADED MODE: Google Search Console has no credentials. Mine opportunities from WebSearch
query data, Growgami's own content gaps (read the repo/site), competitor gaps handed over
by the competitor-content-watch loop, and any presale/sales questions provided. Flag this.

1. READ seo-loops/state/content-brief-backlog.md first. Load current backlog depth and the
   queued opportunity list. Do NOT re-brief a topic already in the backlog.
2. Review the source signals: WebSearch demand, content gaps, competitor gaps, presale Qs.
3. Rank opportunities by (buyer intent x demand x how close to Growgami's services). Pick ONE.
4. Draft ONE complete brief: target keyword/question, search intent, target URL/slug, the
   angle/thesis, must-cover subtopics, internal links, the 2-sentence answer-engine capture,
   and the success metric. Do NOT write the article.
5. WRITE the round to the state file: date, backlog depth, signals reviewed, the full brief,
   queued opportunities, blocked items. If Notion is configured, optionally sync the approved
   brief and record the Notion id.
6. STOP after one brief. If done/blocked, say so explicitly with the evidence.

Post a short summary to #seo: backlog depth this round vs last, the one brief drafted, and a
link to it awaiting approval.
```
