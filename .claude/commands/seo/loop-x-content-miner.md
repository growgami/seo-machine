---
name: X Content-Idea Miner
description: Daily FULLY-WORKING loop that pulls recent tweets from a watchlist of X accounts, ranks proven angles by engagement, writes the top angles to a state file, and optionally drafts our take to Typefully. Yellow — drafts only; nothing auto-publishes.
triggers:
  - "/loop-x-content-miner"
  - "run the x content miner"
  - "mine x content ideas"
  - "what's working on X today"
---

## Objective

High-performing posts in Growgami's niche (crypto / web3 / fintech growth + AI-agency ops) are *proven* content angles. This loop watches a curated list of X accounts, ranks what's working by engagement every morning, and drafts our own take in Growgami's voice — so the team starts each day with proven angles, not a blank page.

This is the ONE loop that is **fully wired to live data today**: twitterapi.io (reads) and Typefully (drafts) are both reachable from our environment.

## Color

**yellow** — it drafts only. Ranked angles go to a state file and (optionally) to Typefully as drafts. Nothing is auto-published; a human reviews and ships.

## Cadence

Daily — every morning 08:00 (one round per day).

## The one change per round

Produce ONE ranked shortlist (default top 8) of the best angles seen across the watchlist, and draft our take on them. It does not post — the "change" is the fresh draft set awaiting approval. One shortlist per round.

## The check (run identically every round)

Run the SAME script against the SAME watchlist every morning: pull each account's recent tweets, drop pure retweets and link/media-only posts, and rank by the SAME engagement score (likes + 2·RTs + replies + 3·quotes + 3·bookmarks, plus a mild per-follower boost). Score/output is directly comparable day to day because the ranking function is fixed in code.

## State file

Path: `seo-loops/state/x-content-miner.md` (written by the script)

Records per round: date/run timestamp; the watchlist used; per-run top-angle table (account, engagement score, likes/RTs/replies/bookmarks, the angle text, source link); draft seeds (our-take starting points); Typefully draft status; blocked/errored handles; queued-next notes.

## Stop rule

- **Hard cap:** 60 rounds (~2 months of daily runs), then human re-scope / re-curate the watchlist.
- **Done:** monitoring-style loop — "done" = a human retires it or the watchlist is exhausted; otherwise runs under the cap.
- **Blocked:** if ALL handles error (twitterapi.io unreachable / bad watchlist), the script writes an empty-run note and exits non-zero — log blocked and stop the round. Individual handle errors are logged and the round continues.

## Budget/routing

- Routine rounds (fetch + rank) run in **pure Node code** — no model tokens at all for the mechanical part.
- Use the **cheap model** to turn draft seeds into finished Growgami-voice posts.
- Escalate to the **flagship model** only for a post that needs real craft and the cheap draft fell flat.
- **Hard cap:** ≤ 60 rounds; the script itself makes only bounded API calls (one call per handle). Nothing auto-publishes, so an untended schedule can't spend or post.

## Tools

- **Ideal AND actual (both reachable today):**
  - **twitterapi.io** (`api.twitterapi.io`) — reads recent tweets per handle. Credentials are injected by the egress proxy in the Growgami environment (no API key needed in code; set `TWITTERAPI_IO_KEY` only when running outside it).
  - **Typefully** (`api.typefully.com`) — drafts posts. Needs an `X-API-KEY` header read from env `TYPEFULLY_API_KEY`; if unset, the script skips drafting gracefully and still writes the state file.
- **Runnable script:** `seo-loops/scripts/x-content-miner.mjs` (zero-dependency Node, built-in `fetch`). Reads the watchlist from `seo-loops/config/watchlist.json` and writes `seo-loops/state/x-content-miner.md`.
- No ACTIVATE line — this loop is **live**, not degraded.

## The full working prompt (run each round)

```
You are the X Content-Idea Miner loop for Growgami (growgami.com), a crypto/web3/fintech
growth marketing agency. This loop is LIVE (twitterapi.io + Typefully are reachable).

1. READ seo-loops/state/x-content-miner.md first to see yesterday's angles — don't re-draft
   an angle you already covered.
2. RUN the miner:
     node seo-loops/scripts/x-content-miner.mjs
   (add --draft to also create Typefully drafts; --draft is skipped gracefully if
   TYPEFULLY_API_KEY is unset). The script fetches the watchlist, ranks by the fixed
   engagement score, and writes the top angles to the state file.
3. READ the fresh top-angle table from the state file. For the best 3-5 angles, write our
   TAKE in Growgami's voice: the underlying insight, how it maps to crypto/web3 growth +
   AI-agency ops, and one concrete example or number. These are DRAFTS.
4. Do NOT publish. If Typefully is configured, the drafts wait there for human review.
5. The script already wrote the round to the state file (date, watchlist, top-angle table,
   draft seeds, Typefully status, blocked handles). Add your finished takes as a note if run
   interactively.
6. STOP after one shortlist. If all handles errored, report blocked and stop.

Post a short summary to #seo: today's top 3 angles with source links and our draft takes,
plus a note that drafts await approval (nothing auto-published). Curate the watchlist in
seo-loops/config/watchlist.json when angles get stale.
```
