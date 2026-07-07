---
name: Answer-Engine Gap Loop
description: Weekly loop that finds buyer questions ChatGPT/Perplexity answer with a competitor's page instead of growgami.com, then drafts exactly ONE page/answer to close the single most valuable gap. Yellow — drafts only; a human ships.
triggers:
  - "/loop-answer-engine-gap"
  - "run the answer-engine gap loop"
  - "find answer-engine gaps"
  - "what questions are we not the answer to"
---

## Objective

Buyers no longer only Google — they ask ChatGPT and Perplexity "which growth agency for a crypto launch?", "how do I get my token listed in AI answers?", etc. Every such question that an answer engine resolves with a competitor's page is a citation we lost. This loop finds those gaps for growgami.com and closes exactly **one** per round by drafting the page/answer that should own it.

## Color

**yellow** — it only ever *drafts* a page or answer; a human reviews and ships it. Nothing is published to growgami.com automatically.

## Cadence

Weekly — every Monday 09:00 (one round per week).

## The one change per round

Draft (or specify) exactly ONE artifact that closes the single highest-value gap found this round: either a net-new answer page for growgami.com, or a targeted edit to an existing page so it directly answers the question. Never batch multiple pages — one change, so next week's check is comparable.

## The check (run identically every round)

Run the SAME fixed question set (stored in the state file) through the answer engine each week and record, per question: **Is growgami.com cited / named in the answer? (yes / no / partial)**. The score = `count(yes+partial) / total questions`. Use the identical question wording every week so the score is comparable week over week.

## State file

Path: `seo-loops/state/answer-engine-gap.md`

Records per round: date; the fixed question set (append new questions but never reword existing ones); per-question presence (yes/no/partial) + which domain currently wins; this round's score; the ONE gap chosen and the artifact drafted (link/path); queued gaps for future rounds; blocked items.

## Stop rule

- **Hard cap:** 26 rounds (~6 months), then require a human to re-scope.
- **Done:** growgami.com is cited/partial on ≥ 80% of the fixed question set for two consecutive rounds.
- **Blocked:** the drafted artifact can't be produced without a decision only a human can make (positioning, a claim needing legal/compliance sign-off, a page that doesn't fit site IA) — write it to the blocked list and stop the round.

## Budget/routing

- Routine rounds (running the question set, diffing against last week, picking the gap): **cheap model**.
- Escalate to the **flagship model** only for the one drafting step, and only if the cheap model's draft fails review.
- **Hard cap:** one drafting escalation per round; at most 26 rounds. An untended schedule can never fan out — one question set, one draft, one round.

## Tools

- **Ideal:** Exa MCP (semantic + answer-engine-grade retrieval to see exactly what the engines surface).
- **Our substitute (today):** `WebSearch` to run the question set and read what surfaces, `WebFetch` to inspect the winning competitor pages, and the repo's own content to check coverage. **Degraded** — treat WebSearch results as a proxy for what ChatGPT/Perplexity cite.
- **ACTIVATE:** wire **Exa MCP** once egress to `api.exa.ai` is allowlisted + a key is provisioned; swap the WebSearch calls for Exa's answer/search endpoints and drop the "degraded" flag.

## The full working prompt (run each round)

```
You are the Answer-Engine Gap loop for Growgami (growgami.com), a crypto/web3/fintech
growth marketing agency.

DEGRADED MODE: Exa is not yet wired. Use WebSearch as a proxy for what ChatGPT/Perplexity
would cite, and WebFetch to read the winning pages. Flag this in your output.

1. READ seo-loops/state/answer-engine-gap.md first. Load the fixed question set and last
   round's scores. Do NOT reword existing questions. Do NOT redo a gap already closed.
2. Run EACH question in the fixed set via WebSearch. For each, record: is growgami.com
   named/cited (yes/no/partial) and which domain currently wins the answer.
3. Compute this round's score = (yes+partial)/total. Compare to last round.
4. Pick the SINGLE highest-value gap: a question with high buyer intent where we are
   absent and a competitor wins. Prefer questions close to Growgami's services.
5. Draft ONE artifact to close it: either a new answer page for growgami.com (title, URL
   slug, the direct answer in the first 2 sentences, supporting sections, internal links,
   and the exact question it targets) OR a specific edit to an existing page. Write in
   Growgami's voice. Do NOT publish — this is a draft for human review.
6. WRITE the round to the state file: date, per-question presence, score, the chosen gap,
   the drafted artifact (or its path), queued gaps, blocked items.
7. STOP after one change. If done/blocked conditions are met, say so explicitly and paste
   the evidence (the score for two rounds, or the blocking decision needed).

Post a short summary to #seo: score this round vs last, the one gap closed, and a link to
the draft awaiting approval.
```
