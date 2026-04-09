# SEO Machine

A self-hostable AI content pipeline that generates, fact-checks, and publishes brand-customisable SEO articles. Fork once, configure your brand voice and guidelines via the admin UI, and ship articles end-to-end.

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        SEO Machine                           │
├───────────────┬──────────────────────┬───────────────────────┤
│  Web :3000    │  Backend :3050       │  Nanoclaw :3060       │
│  Next.js 16   │  Elysia/Bun          │  Elysia/Bun           │
│  React 19     │  8-step pipeline     │  Bot/REST gateway     │
│  Vercel       │  Railway             │  Railway              │
├───────────────┴──────────────────────┴───────────────────────┤
│  Postgres (state + brand config)  │  Redis (workflow state)  │
├───────────────────────────────────┴──────────────────────────┤
│  Contentful (publish)  │  Google Docs (publish)              │
│  Cloudinary (images)   │  Exa API (research)                 │
└──────────────────────────────────────────────────────────────┘
```

| Service      | Port | Framework             | Deploy  | Purpose                                       |
| ------------ | ---- | --------------------- | ------- | --------------------------------------------- |
| **Web**      | 3000 | Next.js 16 + React 19 | Vercel  | Article Studio editorial UI                   |
| **Backend**  | 3050 | Elysia + Bun          | Railway | Pipeline orchestrator, WebSocket, Redis state |
| **Nanoclaw** | 3060 | Elysia + Bun          | Railway | REST API for bots/agents to trigger pipelines |

## Pipeline

8-step orchestrated pipeline with approval gates:

```
Step 0       Step 1   Step 2     Step 3    Step 4         Step 5    Step 6       Step 7
Keywords  →  Plan  →  Research →  Outline →  Write      →  Assess →  Fact Check →  Publish
                                             │
                                        Multi-model
                                       (Gemini + Claude)
```

| Step | Name       | Description                                                        |
| ---- | ---------- | ------------------------------------------------------------------ |
| 0    | Keywords   | Keyword research via Exa API; target selection                     |
| 1    | Plan       | Article plan: angle, structure, H2s, target audience               |
| 2    | Research   | Deep web research to gather supporting facts and sources           |
| 3    | Outline    | Structured outline with section briefs                             |
| 4    | Write      | Multi-model drafting (Gemini Flash + Claude Sonnet via OpenRouter) |
| 5    | Assess     | Side-by-side scoring; best draft selected                          |
| 6    | Fact Check | Claim-level verification with accept / edit / remove actions       |
| 7    | Publish    | Image generation, Cloudinary upload, Contentful or Google Docs     |

## Quick Start

Prerequisites: Bun >= 1.3, Node >= 22, Docker (for local Postgres + Redis).

```bash
# 1. Install dependencies
bun install

# 2. Start Postgres and Redis
docker compose up -d

# 3. Apply database schema
bun run --cwd apps/web db:push

# 4. Seed initial data (brand config + roles)
bun run --cwd apps/web db:seed

# 5. Start all services in watch mode
bun run dev
```

Individual services:

```bash
cd apps/backend  && bun run dev   # :3050
cd apps/web      && bun run dev   # :3000
cd apps/nanoclaw && bun run dev   # :3060
```

## Brand Configuration

All brand-specific content is configured at `/admin/brand` after login — no redeployment required.

| Setting                        | Description                                                           |
| ------------------------------ | --------------------------------------------------------------------- |
| Brand name                     | Appears in article bylines, schema.org metadata                       |
| Brand URL                      | Canonical domain used in structured data                              |
| Voice & tone                   | Writing style guidance injected into every write-step prompt          |
| Target audience                | Audience descriptor used during planning and writing                  |
| Editorial guidelines           | Markdown freeform — style rules, structure preferences, what to avoid |
| Banned words                   | Comma-separated list; flagged during assessment                       |
| Required terminology           | Terms that must appear; checked during fact-check step                |
| Schema.org Organization        | JSON-LD org block injected on publish                                 |
| Publisher path template        | Contentful path or Google Docs folder template                        |
| Intro formula character limits | Min/max chars for article intro paragraphs                            |
| Assessment rubric weights      | Per-criterion weights used during Step 5 scoring                      |

The backend reads brand config from the `brand_config` Postgres table on startup and caches it in memory. Changes saved via the admin UI invalidate the cache immediately.

## Environment Variables

### Backend

| Variable                      | Required | Description                                              |
| ----------------------------- | -------- | -------------------------------------------------------- |
| `DATABASE_URL`                | **yes**  | Postgres connection string (`seo_machine` db)            |
| `REDIS_URL`                   | **yes**  | Redis connection string                                  |
| `OPENROUTER_API_KEY`          | **yes**  | Primary LLM routing (Gemini, Claude)                     |
| `EXA_API_KEY`                 | **yes**  | Web search for keyword research + researcher             |
| `GOOGLE_AI_STUDIO_KEY`        | **yes**  | Gemini direct access / image generation                  |
| `CLOUDINARY_CLOUD_NAME`       | **yes**  | Image CDN cloud name                                     |
| `CLOUDINARY_API_KEY`          | **yes**  | Image CDN API key                                        |
| `CLOUDINARY_API_SECRET`       | **yes**  | Image CDN API secret                                     |
| `API_AUTH_KEY`                | **yes**  | Bearer token guarding all backend endpoints              |
| `NODE_ENV`                    | no       | Set to `production` for prod deploys                     |
| `PORT`                        | no       | HTTP listen port (default `3050`)                        |
| `CONTENTFUL_MANAGEMENT_TOKEN` | optional | Required when publishing to Contentful                   |
| `CONTENTFUL_SPACE_ID`         | optional | Contentful space ID                                      |
| `CONTENTFUL_ENVIRONMENT`      | optional | Contentful environment (default `master`)                |
| `CONTENTFUL_CONTENT_TYPE_ID`  | optional | Content type ID (default `article`)                      |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | optional | Service account for Google Docs export + GA4             |
| `GOOGLE_DOCS_FOLDER_ID`       | optional | Target Drive folder for Google Docs exports              |
| `GA4_PROPERTY_ID`             | optional | Google Analytics 4 property ID                           |
| `TOGETHER_API_KEY`            | optional | Alternative image generation provider                    |
| `CEREBRAS_API_KEY`            | optional | Cerebras inference                                       |
| `PERPLEXITY_API_KEY`          | optional | Perplexity researcher                                    |
| `SENTRY_DSN`                  | optional | Error tracking                                           |
| `POSTHOG_KEY`                 | optional | Server-side pipeline analytics                           |
| `POSTHOG_HOST`                | optional | PostHog ingest host (default `https://us.i.posthog.com`) |
| `AXIOM_TOKEN`                 | optional | Structured logging / OpenTelemetry traces                |
| `AXIOM_DATASET`               | optional | Axiom dataset name                                       |
| `CORS_ORIGINS`                | optional | Comma-separated allowed origins                          |

### Web

| Variable                            | Required | Description                                              |
| ----------------------------------- | -------- | -------------------------------------------------------- |
| `DATABASE_URL`                      | **yes**  | Postgres connection string (auth + brand config)         |
| `GOOGLE_CLIENT_ID`                  | **yes**  | Google OAuth client ID                                   |
| `GOOGLE_CLIENT_SECRET`              | **yes**  | Google OAuth client secret                               |
| `BETTER_AUTH_SECRET`                | **yes**  | Random secret for session signing                        |
| `NEXT_PUBLIC_BETTER_AUTH_URL`       | **yes**  | Full URL of the web app (e.g. `https://app.example.com`) |
| `NEXT_PUBLIC_API_CLIENT_URL`        | **yes**  | Full URL of the backend (e.g. `https://api.example.com`) |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | **yes**  | Cloudinary cloud name for client uploads                 |
| `NEXT_PUBLIC_AXIOM_TOKEN`           | optional | Client-side Axiom token                                  |
| `NEXT_PUBLIC_AXIOM_DATASET`         | optional | Client-side Axiom dataset                                |
| `NEXT_PUBLIC_SENTRY_DSN`            | optional | Client-side Sentry DSN                                   |

### Nanoclaw

| Variable           | Required | Description                                           |
| ------------------ | -------- | ----------------------------------------------------- |
| `BACKEND_URL`      | **yes**  | Backend base URL (e.g. `http://localhost:3050`)       |
| `BACKEND_AUTH_KEY` | **yes**  | Backend `API_AUTH_KEY` value for upstream calls       |
| `NANOCLAW_API_KEY` | **yes**  | Guards all Nanoclaw endpoints in production           |
| `WEBHOOK_SECRET`   | optional | HMAC secret for verifying incoming webhook signatures |
| `CORS_ORIGINS`     | optional | Comma-separated allowed origins                       |
| `SENTRY_DSN`       | optional | Error tracking                                        |
| `PORT`             | optional | HTTP listen port (default `3060`)                     |

## Nanoclaw API

Bot-facing REST gateway for programmatic pipeline triggering.

```bash
# Start a pipeline (auto-runs all 8 steps)
curl -X POST https://<nanoclaw>/generate \
  -H "Authorization: Bearer $NANOCLAW_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"topic": "best practices for technical SEO", "publishTarget": "contentful"}'

# Start a pipeline, pause after keyword research for manual approval
curl -X POST https://<nanoclaw>/generate \
  -H "Authorization: Bearer $NANOCLAW_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"topic": "best practices for technical SEO", "autoApprove": false}'

# Approve a paused workflow
curl -X POST https://<nanoclaw>/approve/$PIPELINE_ID \
  -H "Authorization: Bearer $NANOCLAW_API_KEY"

# Check pipeline status
curl https://<nanoclaw>/status/$PIPELINE_ID \
  -H "Authorization: Bearer $NANOCLAW_API_KEY"

# Fetch generated content
curl https://<nanoclaw>/content/$PIPELINE_ID \
  -H "Authorization: Bearer $NANOCLAW_API_KEY"

# Publish a completed workflow
curl -X POST https://<nanoclaw>/publish/$PIPELINE_ID \
  -H "Authorization: Bearer $NANOCLAW_API_KEY"

# Discover available capabilities (no auth required)
curl https://<nanoclaw>/capabilities
```

- `POST /generate` auto-runs the full pipeline by default (`autoApprove` defaults to `true`).
- `autoApprove: false` pauses after Step 0 (keyword research) and returns `awaiting_approval`.
- Incoming webhooks are verified via HMAC-SHA256 using `WEBHOOK_SECRET` when set.

## Article Studio UI

| Section    | Purpose                                                 |
| ---------- | ------------------------------------------------------- |
| Config     | Article type, tone, length, audience                    |
| Keywords   | Research results, target keyword selection              |
| Comparison | Side-by-side multi-model drafts with scoring breakdown  |
| Editor     | Markdown editor with live preview and autosave          |
| Images     | Hero + inline image management, AI reroll               |
| Fact Check | Claim verification with accept / edit / remove controls |
| Publish    | SEO metadata editor, SERP preview, publish to CMS       |

## Security

| Service  | Auth method                        | Key variable         |
| -------- | ---------------------------------- | -------------------- |
| Backend  | Bearer / x-api-key / query `token` | `API_AUTH_KEY`       |
| Nanoclaw | Bearer / x-api-key                 | `NANOCLAW_API_KEY`   |
| Web      | Google OAuth + session cookie      | `BETTER_AUTH_SECRET` |

- All auth comparisons use timing-safe equality.
- CORS locked to specific production domain in production.
- Health endpoints expose only: status, commit SHA prefix, uptime.

## Tech Stack

| Layer     | Technology                                         |
| --------- | -------------------------------------------------- |
| Runtime   | Bun 1.3                                            |
| Frontend  | Next.js 16, React 19, TailwindCSS 4, Framer Motion |
| Backend   | Elysia, Redis, WebSocket                           |
| UI        | shadcn/ui, Radix, Lexical editor                   |
| State     | Zustand, TanStack Query                            |
| Auth      | Better-Auth (Google OAuth, session cookies)        |
| Database  | Postgres (Drizzle ORM), Redis (workflow state)     |
| CMS       | Contentful (Management API)                        |
| Images    | Cloudinary, Gemini Image API, Together AI          |
| Search    | Exa API                                            |
| AI Models | OpenRouter (Gemini Flash, Claude Sonnet)           |
| Monorepo  | Turborepo                                          |

## Observability

All optional — configure via environment variables.

| Service      | Purpose                                                                                | Variables                                    |
| ------------ | -------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Sentry**   | Error tracking, 10% trace sampling                                                     | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`       |
| **Langfuse** | LLM call tracing (model, tokens, prompt/output, latency, cost)                         | `LANGFUSE_SECRET_KEY`, `LANGFUSE_PUBLIC_KEY` |
| **PostHog**  | Pipeline lifecycle events (`pipeline.started`, `step.completed`, `completed`, `error`) | `POSTHOG_KEY`, `POSTHOG_HOST`                |
| **Axiom**    | OpenTelemetry distributed traces, structured logs                                      | `AXIOM_TOKEN`, `AXIOM_DATASET`               |

- All tracing is fire-and-forget and never blocks the pipeline hot path.
- Error messages sent to third parties are sanitized to strip connection strings and API keys.

## Testing

```bash
# Full suite
bun test

# Backend module tests
bun test apps/backend/src/modules/

# Frontend component tests
bun test apps/web/components/
```

## License

MIT
