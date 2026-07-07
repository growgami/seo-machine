#!/usr/bin/env node
/**
 * x-content-miner.mjs — X (Twitter) content-idea miner for the Growgami SEO Loop Library
 *
 * WHAT IT DOES
 *   1. Reads a watchlist of X accounts from seo-loops/config/watchlist.json
 *   2. Pulls each account's recent tweets from twitterapi.io
 *   3. Ranks every tweet by an engagement score (likes + RTs + replies + quotes + bookmarks,
 *      with a light per-follower normalisation so smaller accounts aren't drowned out)
 *   4. Writes the top angles to the loop state file seo-loops/state/x-content-miner.md
 *   5. OPTIONALLY drafts posts to Typefully (only if TYPEFULLY_API_KEY is set) — nothing
 *      is ever auto-published; Typefully drafts wait for a human to review and ship.
 *
 * USAGE
 *   node seo-loops/scripts/x-content-miner.mjs
 *   node seo-loops/scripts/x-content-miner.mjs --watchlist=path/to/watchlist.json
 *   node seo-loops/scripts/x-content-miner.mjs --out=path/to/state.md
 *   node seo-loops/scripts/x-content-miner.mjs --draft          # also create Typefully drafts
 *   node seo-loops/scripts/x-content-miner.mjs --top=10         # override topAngles
 *
 * ENV
 *   TWITTERAPI_IO_KEY   Optional. twitterapi.io API key sent as the `x-api-key` header.
 *                       In the Growgami agent environment the egress proxy injects the
 *                       credential automatically, so this is usually NOT needed. Set it if
 *                       you run the script outside that environment.
 *   TYPEFULLY_API_KEY   Optional. If set AND --draft is passed, the top angles are drafted
 *                       to Typefully via the X-API-KEY header. If unset, drafting is skipped
 *                       gracefully (the script still writes the state file).
 *
 * DEPENDENCIES: none. Node 18+ (built-in global fetch).
 * COLOR: yellow — drafts only, nothing auto-publishes.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// ─── Proxy bootstrap ───────────────────────────────────────────────────────────
// Node's built-in fetch (undici) does NOT read HTTP(S)_PROXY unless env-proxy
// support is enabled at process start. In sandboxed/agent environments all egress
// is tunnelled through a proxy, so if one is configured but not yet active we
// re-exec ourselves once with --use-env-proxy. This keeps the script zero-dep and
// makes it "just work" regardless of how it's launched. Harmless everywhere else.
{
  const proxyConfigured =
    process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
  const alreadyEnabled =
    process.env.NODE_USE_ENV_PROXY === '1' ||
    (process.execArgv || []).some((a) => a.includes('use-env-proxy')) ||
    process.env.__X_MINER_REEXEC === '1';
  if (proxyConfigured && !alreadyEnabled) {
    const r = spawnSync(
      process.execPath,
      ['--use-env-proxy', fileURLToPath(import.meta.url), ...process.argv.slice(2)],
      { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', __X_MINER_REEXEC: '1' } }
    );
    process.exit(r.status ?? 1);
  }
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

// ─── CLI args ─────────────────────────────────────────────────────────────────
const args = Object.fromEntries(
  process.argv.slice(2)
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const [k, v] = a.slice(2).split('=');
      return [k, v ?? true];
    })
);

const WATCHLIST_PATH = resolve(
  args.watchlist ? String(args.watchlist) : resolve(REPO_ROOT, 'seo-loops/config/watchlist.json')
);
const OUT_PATH = resolve(
  args.out ? String(args.out) : resolve(REPO_ROOT, 'seo-loops/state/x-content-miner.md')
);
const WANT_DRAFT = Boolean(args.draft);

const TW_KEY = process.env.TWITTERAPI_IO_KEY; // optional — proxy injects creds in Growgami env
const TYPEFULLY_KEY = process.env.TYPEFULLY_API_KEY;

const TW_HEADERS = TW_KEY ? { 'x-api-key': TW_KEY } : {};

// ─── Helpers ────────────────────────────────────────────────────────────────
function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Tweet text with URLs and @mentions stripped — used to judge if there's a real "angle". */
function substantiveText(text) {
  return String(text || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/@\w+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Fetch JSON with a timeout; never throws — returns { ok, status, body }. */
async function getJSON(url, headers = {}, timeoutMs = 20000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ac.signal });
    const text = await res.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    return { ok: res.ok, status: res.status, body };
  } catch (err) {
    return { ok: false, status: 0, body: String(err?.message || err) };
  } finally {
    clearTimeout(t);
  }
}

/** twitterapi.io returns tweets under data.tweets. Normalise the fields we care about. */
function normaliseTweet(t) {
  const likes = num(t.likeCount);
  const rts = num(t.retweetCount);
  const replies = num(t.replyCount);
  const quotes = num(t.quoteCount);
  const bookmarks = num(t.bookmarkCount);
  const views = num(t.viewCount);
  return {
    id: t.id,
    url: t.url || t.twitterUrl || (t.id ? `https://x.com/i/status/${t.id}` : ''),
    text: (t.text || '').replace(/\s+/g, ' ').trim(),
    author: t.author?.userName || '',
    followers: num(t.author?.followers),
    likes,
    rts,
    replies,
    quotes,
    bookmarks,
    views,
    createdAt: t.createdAt || '',
    isReply: Boolean(t.isReply),
    isRetweet: (t.text || '').startsWith('RT @'),
  };
}

/**
 * Engagement score. Raw interaction weight, plus a mild per-follower boost so a
 * high-ratio post from a smaller account can still surface. Bookmarks and quotes
 * are weighted a bit higher — they signal "this is a reusable idea", which is
 * exactly what we're mining for.
 */
function scoreTweet(t) {
  const raw = t.likes + t.rts * 2 + t.replies + t.quotes * 3 + t.bookmarks * 3;
  const ratio = t.followers > 0 ? raw / t.followers : 0;
  return raw + ratio * 5000;
}

async function fetchRecentTweets(handle, maxTweets) {
  const url = `https://api.twitterapi.io/twitter/user/last_tweets?userName=${encodeURIComponent(handle)}`;
  const res = await getJSON(url, TW_HEADERS);
  if (!res.ok || res.status !== 200) {
    return { handle, error: `HTTP ${res.status}: ${typeof res.body === 'string' ? res.body.slice(0, 160) : JSON.stringify(res.body).slice(0, 160)}` };
  }
  const tweets = res.body?.data?.tweets;
  if (!Array.isArray(tweets)) {
    return { handle, error: `unexpected response shape (no data.tweets): ${JSON.stringify(res.body).slice(0, 160)}` };
  }
  const normalised = tweets
    .map(normaliseTweet)
    // Skip pure retweets, empties, and link/media-only posts (no real prose to mine).
    .filter((t) => !t.isRetweet && substantiveText(t.text).length >= 15)
    .slice(0, maxTweets);
  return { handle, tweets: normalised };
}

async function draftToTypefully(angle) {
  const body = {
    content: angle.draft,
    threadify: false,
    share: false,
  };
  const res = await fetch('https://api.typefully.com/v1/drafts/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': `Bearer ${TYPEFULLY_KEY}`,
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text.slice(0, 200) };
}

/** Turn a mined tweet into a first-draft "our take" prompt seed for Growgami's voice. */
function toDraft(t) {
  return [
    `Angle seen on @${t.author}: "${t.text.slice(0, 180)}${t.text.length > 180 ? '…' : ''}"`,
    '',
    'Growgami take (rewrite in our own voice before shipping):',
    '- What is the underlying insight?',
    '- How does it map to crypto/web3 growth + AI-agency ops?',
    '- One concrete example or number we can add.',
    '',
    `Source: ${t.url}`,
  ].join('\n');
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const runAt = new Date().toISOString();
  console.log(`x-content-miner :: run ${runAt}`);

  if (!existsSync(WATCHLIST_PATH)) {
    console.error(`ERROR: watchlist not found at ${WATCHLIST_PATH}`);
    process.exit(1);
  }

  let cfg;
  try {
    cfg = JSON.parse(await readFile(WATCHLIST_PATH, 'utf8'));
  } catch (err) {
    console.error(`ERROR: could not parse watchlist JSON: ${err.message}`);
    process.exit(1);
  }

  const handles = Array.isArray(cfg.handles) ? cfg.handles.filter((h) => typeof h === 'string' && h.trim()) : [];
  if (handles.length === 0) {
    console.error('ERROR: watchlist has no `handles` array (or it is empty).');
    process.exit(1);
  }
  const maxTweets = num(cfg.maxTweetsPerHandle) || 20;
  const topN = num(args.top) || num(cfg.topAngles) || 8;

  console.log(`Watchlist: ${handles.length} handles — ${handles.join(', ')}`);
  console.log(`twitterapi.io key: ${TW_KEY ? 'from env' : 'not set (relying on proxy-injected creds)'}`);

  // Fetch all handles (sequentially to stay polite; the list is small).
  const collected = [];
  const errors = [];
  for (const handle of handles) {
    const clean = handle.replace(/^@/, '');
    const r = await fetchRecentTweets(clean, maxTweets);
    if (r.error) {
      console.warn(`  ! @${clean}: ${r.error}`);
      errors.push({ handle: clean, error: r.error });
    } else {
      console.log(`  ✓ @${clean}: ${r.tweets.length} tweets`);
      collected.push(...r.tweets);
    }
  }

  if (collected.length === 0) {
    console.error('No tweets collected from any handle. Writing an empty-run note and exiting non-zero.');
    await writeState({ runAt, handles, top: [], errors, note: 'No tweets collected — check watchlist handles and twitterapi.io connectivity.' });
    process.exit(2);
  }

  // Rank
  const ranked = collected
    .map((t) => ({ ...t, score: scoreTweet(t) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
    .map((t) => ({ ...t, draft: toDraft(t) }));

  console.log(`\nTop ${ranked.length} angles:`);
  for (const [i, t] of ranked.entries()) {
    console.log(`  ${i + 1}. @${t.author} — score ${Math.round(t.score)} — ${t.likes}♥ ${t.rts}↻ ${t.replies}💬 — ${t.text.slice(0, 80)}`);
  }

  // Optional Typefully drafting
  let draftSummary = 'skipped';
  if (WANT_DRAFT) {
    if (!TYPEFULLY_KEY) {
      draftSummary = 'skipped — TYPEFULLY_API_KEY not set';
      console.log('\nTypefully drafting requested but TYPEFULLY_API_KEY is unset — skipping gracefully.');
    } else {
      console.log('\nDrafting top angles to Typefully…');
      let okCount = 0;
      for (const a of ranked) {
        const r = await draftToTypefully(a);
        if (r.ok) okCount++;
        else console.warn(`  ! Typefully draft failed (HTTP ${r.status}): ${r.body}`);
      }
      draftSummary = `${okCount}/${ranked.length} drafts created in Typefully`;
      console.log(`  ${draftSummary}`);
    }
  } else {
    draftSummary = 'not requested (pass --draft to enable)';
  }

  await writeState({ runAt, handles, top: ranked, errors, draftSummary });
  console.log(`\nState written to ${OUT_PATH}`);
}

async function writeState({ runAt, handles, top, errors, draftSummary, note }) {
  const lines = [];
  lines.push('# X content-idea miner — state log');
  lines.push('');
  lines.push('> Loop color: **yellow** (drafts only — nothing auto-publishes).');
  lines.push('> Newest run at top. Each run = one round of the `loop-x-content-miner` loop.');
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push(`## Run ${runAt}`);
  lines.push('');
  lines.push(`- **Watchlist:** ${handles.map((h) => '@' + String(h).replace(/^@/, '')).join(', ')}`);
  lines.push(`- **Typefully drafting:** ${draftSummary || 'n/a'}`);
  if (note) lines.push(`- **Note:** ${note}`);
  if (errors && errors.length) {
    lines.push(`- **Blocked / errors:** ${errors.map((e) => `@${e.handle} (${e.error})`).join('; ')}`);
  } else {
    lines.push('- **Blocked / errors:** none');
  }
  lines.push('');
  if (top && top.length) {
    lines.push('### Top angles this round');
    lines.push('');
    lines.push('| # | Account | Score | ♥ Likes | ↻ RTs | 💬 Replies | 🔖 Bookmarks | Angle |');
    lines.push('|---|---------|------:|--------:|------:|-----------:|------------:|-------|');
    top.forEach((t, i) => {
      const angle = t.text.replace(/\|/g, '\\|').slice(0, 120);
      lines.push(`| ${i + 1} | [@${t.author}](${t.url}) | ${Math.round(t.score)} | ${t.likes} | ${t.rts} | ${t.replies} | ${t.bookmarks} | ${angle} |`);
    });
    lines.push('');
    lines.push('### Draft seeds (rewrite in Growgami voice before shipping)');
    lines.push('');
    top.forEach((t, i) => {
      lines.push(`<details><summary>${i + 1}. @${t.author} — ${t.text.slice(0, 70)}…</summary>`);
      lines.push('');
      lines.push('```');
      lines.push(t.draft);
      lines.push('```');
      lines.push('');
      lines.push('</details>');
    });
    lines.push('');
  }
  lines.push('### Queued next');
  lines.push('- Curate the watchlist in `seo-loops/config/watchlist.json`.');
  lines.push('- Review the draft seeds above; approve the ones worth shipping.');
  lines.push('');

  await mkdir(dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, lines.join('\n'), 'utf8');
}

main().catch((err) => {
  console.error('FATAL:', err?.stack || err);
  process.exit(1);
});
