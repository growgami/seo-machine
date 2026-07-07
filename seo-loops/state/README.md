# Loop state files

Every loop reads its state file **before** each round and appends to it **after**. This is the loop's memory: it's how a loop never redoes finished work, and how this week's check score stays comparable to last week's.

- One file per loop: `seo-loops/state/<loop>.md`.
- State files are **runtime output** — they are git-ignored (see `.gitignore` here). Only this README and `.gitkeep` are committed. The `x-content-miner.md` file is written by `seo-loops/scripts/x-content-miner.mjs`; the rest are written by the agent running each loop.

## Format (a dated markdown log, newest entry at top)

Each round appends one entry with these fields:

- **Date / run timestamp** — when the round ran.
- **What changed this round** — the ONE change (or, for a green loop, the snapshot logged). Loops make exactly one change per round.
- **The check score** — the result of the identical-every-round check, so the trend is comparable (e.g. answer-engine coverage %, failing-page count, share-of-model %, backlog depth).
- **What's queued next** — opportunities/gaps found but deliberately deferred (one change per round means the rest wait here).
- **Blocked items** — anything that needs a human decision, a missing credential, or an unreachable tool. A round that hits a blocker logs it here and stops.

## Filled example

```markdown
# Answer-engine gap loop — state log

> Loop color: yellow (drafts only — a human ships).
> Newest run at top. Fixed question set is append-only; never reword existing questions.

---

## Round 2026-07-06 (Mon)

- **Check score:** coverage 4/10 = 40% (last round 3/10 = 30%, +10pts).
- **Fixed question set (append-only):**
  | # | Question | growgami.com? | Current winner |
  |---|----------|---------------|----------------|
  | 1 | best crypto growth agency | partial | competitor-a.com |
  | 2 | how to get a token into AI answers | no | competitor-b.io |
  | 3 | web3 marketing agency for token launch | yes | growgami.com |
  | 4 | crypto content marketing pricing | no | competitor-a.com |
- **What changed this round (the ONE change):** drafted answer page
  `/answers/get-token-cited-in-ai` targeting Q2 (2-sentence answer up top,
  4 sections, 3 internal links). Draft path: PR #123 (awaiting review).
- **Queued next:** Q4 (pricing page) — deferred to next round.
- **Blocked:** Q1 needs a client-results claim that needs compliance sign-off
  before we can strengthen the page. Flagged to #seo.

## Round 2026-06-29 (Mon)

- **Check score:** coverage 3/10 = 30%.
- **What changed this round:** drafted `/answers/web3-launch-marketing` (Q3) —
  now cited.
- **Queued next:** Q2, Q4.
- **Blocked:** none.
```
