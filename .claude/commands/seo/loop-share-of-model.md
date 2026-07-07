---
name: Share-of-Model Brand Watch
description: Weekly read-only loop that asks AI engines the same fixed "best [category]" questions and logs whether Growgami appears in the answer, building a share-of-model trend over time. Green — reads and logs only.
triggers:
  - "/loop-share-of-model"
  - "run the share of model watch"
  - "check our AI brand visibility"
  - "share of model"
---

## Objective

When a buyer asks an AI engine "best crypto growth agency" / "best web3 marketing partner", Growgami is either in the answer or invisible. This loop asks the SAME question set every week and logs where we stand — building a "share of model" (SoM) trend so we can see visibility rising or falling before it shows up in revenue.

## Color

**green** — read-only. It only queries engines and writes to its own state file. It never drafts or ships anything, so it is safe to run unattended.

## Cadence

Weekly — every Wednesday 09:00 (one round per week).

## The one change per round

The only "change" a green loop makes is to its own log: append this week's SoM snapshot. It does not edit pages or draft anything. (One snapshot per round.)

## The check (run identically every round)

Ask the SAME fixed set of "best [category]" questions, worded identically each week, and record per question: does Growgami appear? (yes / no), at what rank/position in the answer, and which competitors appear. Score = **share of model = count(questions where Growgami appears) / total questions**, plus the average rank when present.

## State file

Path: `seo-loops/state/share-of-model.md`

Records per round: date; the fixed question set (append-only, never reworded); per-question yes/no + rank + competitors named; this round's SoM score + average rank; delta vs last round; notable competitor movements; blocked items.

## Stop rule

- **Hard cap:** 52 rounds (~1 year), then human re-scope.
- **Done:** this is a monitoring loop — "done" = a human decides to retire it. It otherwise runs indefinitely under the cap.
- **Blocked:** an engine is unreachable or rate-limited for the round — log the gap for that engine and continue with the others; if ALL engines fail, log blocked and stop the round.

## Budget/routing

- Routine rounds (asking the fixed questions, parsing presence/rank, logging): **cheap model** — this loop should almost never need the flagship.
- Escalate to the **flagship model** only if answer parsing is genuinely ambiguous (e.g. Growgami named indirectly) and the cheap model can't decide.
- **Hard cap:** ≤ 52 rounds; one fixed question set; read-only, so it can never run up a bill beyond the query calls.

## Tools

- **Ideal:** Perplexity API (ask real "best [category]" questions and read the cited answer).
- **Our substitute (today):** ask the identical fixed question set via `WebSearch` and/or an available LLM, and log presence/rank. **Degraded** — WebSearch is a proxy for a real answer-engine response.
- **ACTIVATE:** wire **Perplexity API** once egress to `api.perplexity.ai` is allowlisted + a key is provisioned; send the same fixed questions to Perplexity, log the cited answer, and drop the "degraded" flag. (Optionally add other engines with the same question set.)

## The full working prompt (run each round)

```
You are the Share-of-Model Brand Watch loop for Growgami (growgami.com), a crypto/web3/
fintech growth marketing agency. You are READ-ONLY — you log, you never draft or edit.

DEGRADED MODE: Perplexity is not yet wired. Ask the fixed question set via WebSearch (and
an available LLM) as a proxy for an answer-engine response. Flag this in your output.

1. READ seo-loops/state/share-of-model.md first. Load the fixed question set and last
   round's SoM. Do NOT reword existing questions.
2. Ask EACH question exactly as written. For each, record: does Growgami appear (yes/no),
   its rank/position in the answer, and which competitors appear.
3. Compute share of model = (# questions where Growgami appears)/total, plus average rank
   when present. Compute the delta vs last round.
4. APPEND this week's snapshot to the state file: date, per-question yes/no + rank +
   competitors, SoM score, average rank, delta, notable competitor movement, blocked items.
5. Do NOT change any page or draft anything. STOP after logging.

Post a short summary to #seo: SoM this round vs last, average rank, and any competitor that
newly appeared or overtook us. (Read-only — nothing to approve.)
```
