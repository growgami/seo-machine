---
name: Programmatic-Page Quality Gate
description: Weekly loop that catches the worst thin/duplicate pattern in growgami.com's templated/programmatic pages before Google indexes it and drags the whole site down. Fixes ONE pattern per round. Yellow — drafts the fix; a human ships.
triggers:
  - "/loop-page-quality-gate"
  - "run the page quality gate"
  - "check programmatic page quality"
  - "find thin or duplicate pages"
---

## Objective

Templated / programmatically generated pages (the SEO Machine's whole output surface) leak thin, near-duplicate, or empty pages into Google's index. A cluster of low-quality pages drags ranking for the *entire* site. This loop catches the worst pattern each round and fixes exactly **one** before Google penalises it.

## Color

**yellow** — it identifies the pattern and drafts the fix (template change, noindex list, or content spec); a human reviews and ships the change or deploy.

## Cadence

Weekly — every Tuesday 09:00 (one round per week).

## The one change per round

Fix the single worst-offending pattern: e.g. draft a template change that adds the missing unique content block, produce a `noindex` list for a duplicate cluster, or write the content spec for the thinnest page type. One pattern per round — not a site-wide sweep.

## The check (run identically every round)

Sample the SAME way each week: pull the generated/programmatic page set (from the repo's output or the CMS), and score each against a fixed rubric — **word count of unique (non-boilerplate) body text, duplicate-title/H1 count, duplicate-meta-description count, and thin-page count (< 150 unique words)**. The score = number of pages failing the rubric. Same rubric, same thresholds every week so the trend is comparable.

## State file

Path: `seo-loops/state/page-quality-gate.md`

Records per round: date; total pages sampled; failing counts per rubric dimension; the worst pattern identified; the ONE fix drafted (what + where); queued patterns; blocked items; and the running failing-page count (the check score).

## Stop rule

- **Hard cap:** 26 rounds, then human re-scope.
- **Done:** zero pages fail the rubric for two consecutive rounds.
- **Blocked:** the fix requires a template/architecture decision, a product data source that doesn't exist, or a deploy only a human can authorise — log it and stop the round.

## Budget/routing

- Routine rounds (sampling pages, scoring against the rubric, ranking patterns): **cheap model**.
- Escalate to the **flagship model** only to author a non-trivial template fix or content spec, and only if the cheap draft fails review.
- **Hard cap:** one escalation per round; ≤ 26 rounds. No auto-deploys.

## Tools

- **Ideal:** Google Search Console MCP (see exactly which templated pages Google indexed, impressions, and thin-content signals).
- **Our substitute (today):** inspect generated pages/templates directly in this repo (`apps/`, the pipeline output) and the CMS output, plus `WebSearch` (`site:growgami.com`) to estimate what's indexed. **Degraded** — no real impression/coverage data; we infer quality from the source, not from Google's index report.
- **ACTIVATE:** wire **Google Search Console MCP** once a Google Cloud service account + property access is provisioned (GSC is network-reachable but has no credentials today). Swap the `site:` estimates for real Coverage/Indexing + Performance data and drop the "degraded" flag.

## The full working prompt (run each round)

```
You are the Programmatic-Page Quality Gate loop for Growgami (growgami.com).

DEGRADED MODE: Google Search Console has no credentials. Inspect the generated pages and
templates directly in this repo and the CMS output, and use WebSearch (site:growgami.com)
to estimate indexation. Flag this in your output.

1. READ seo-loops/state/page-quality-gate.md first. Load last round's failing counts and
   the queued patterns. Do NOT redo a pattern already fixed.
2. Sample the programmatic/templated page set the SAME way as last round.
3. Score every sampled page against the fixed rubric: unique (non-boilerplate) word count,
   duplicate title/H1, duplicate meta description, thin (< 150 unique words). Count failures.
4. Identify the SINGLE worst pattern (the template or page type producing the most / most
   dangerous failures — duplicate clusters are more dangerous than isolated thin pages).
5. Draft ONE fix: a template change (with the exact unique-content block to add), a noindex
   list for a duplicate cluster, or a content spec for the thinnest type. Do NOT deploy.
6. WRITE the round to the state file: date, pages sampled, failing counts per dimension,
   the worst pattern, the drafted fix, queued patterns, blocked items, running failing count.
7. STOP after one change. If done/blocked, say so explicitly with the evidence.

Post a short summary to #seo: failing-page count this round vs last, the one pattern fixed,
and a link to the drafted fix awaiting approval.
```
