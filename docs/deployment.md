# Production Deployment Guide

## Infrastructure Overview

| Service    | Platform                   | Notes                                   |
| ---------- | -------------------------- | --------------------------------------- |
| Backend    | Railway                    | Bun compiled binary (`./server`)        |
| Nanoclaw   | Railway                    | Bun, separate service from backend      |
| Web        | Vercel                     | Next.js 16, Bun runtime                 |
| Redis      | Railway add-on or external | Required by backend                     |
| PostgreSQL | Railway or external        | Required by web (Better-Auth + Drizzle) |

Database name: `seo_machine`. Postgres user: `seo`. Password: env-driven via `DATABASE_URL`.

---

## Pre-deployment Checklist

- [ ] All required env vars set — none left as `"placeholder"` or empty string
- [ ] `REDIS_URL` is reachable from the backend Railway service
- [ ] `DATABASE_URL` is reachable from Vercel; run `bun run db:push` before first deploy
- [ ] `bun run --cwd apps/web db:seed` has been run to populate initial brand config
- [ ] `BETTER_AUTH_SECRET` is a strong random value (not a dev default)
- [ ] `CORS_ORIGINS` set to the Vercel production domain (e.g. `https://app.example.com`)
- [ ] `NEXT_PUBLIC_API_CLIENT_URL` points to the Railway backend URL
- [ ] `NEXT_PUBLIC_BETTER_AUTH_URL` points to the Vercel web URL
- [ ] Google OAuth credentials created; authorized redirect URI includes production domain
- [ ] Cloudinary cloud configured; keys are real, not `"placeholder"`
- [ ] Sentry projects created for backend (`@sentry/bun`) and web (`@sentry/nextjs`); DSNs set
- [ ] If publishing to Contentful: space exists with content type matching `CONTENTFUL_CONTENT_TYPE_ID`
- [ ] If publishing to Google Docs: `GOOGLE_SERVICE_ACCOUNT_JSON` and `GOOGLE_DOCS_FOLDER_ID` set
- [ ] Nanoclaw has both `BACKEND_AUTH_KEY` and `NANOCLAW_API_KEY` set
- [ ] Smoke tests pass locally (`GET /health` on all three services returns `200`)

---

## Backend (Railway)

### Environment Variables

| Variable                      | Required | Default       | Description                                  |
| ----------------------------- | -------- | ------------- | -------------------------------------------- |
| `NODE_ENV`                    | no       | `development` | Set to `production`                          |
| `PORT`                        | no       | `3050`        | HTTP listen port                             |
| `DATABASE_URL`                | **yes**  | —             | Postgres connection string                   |
| `REDIS_URL`                   | **yes**  | —             | Redis connection string                      |
| `OPENROUTER_API_KEY`          | **yes**  | —             | Primary LLM routing                          |
| `EXA_API_KEY`                 | **yes**  | —             | Web search (keyword research + researcher)   |
| `GOOGLE_AI_STUDIO_KEY`        | **yes**  | —             | Gemini direct access / image generation      |
| `CLOUDINARY_CLOUD_NAME`       | **yes**  | —             | Image CDN                                    |
| `CLOUDINARY_API_KEY`          | **yes**  | —             | Image CDN — warn if `"placeholder"`          |
| `CLOUDINARY_API_SECRET`       | **yes**  | —             | Image CDN — warn if `"placeholder"`          |
| `API_AUTH_KEY`                | **yes**  | —             | Bearer token guarding all backend endpoints  |
| `CORS_ORIGINS`                | no       | `""`          | Comma-separated allowed origins              |
| `CONTENTFUL_MANAGEMENT_TOKEN` | optional | `""`          | Required when publishing to Contentful       |
| `CONTENTFUL_SPACE_ID`         | optional | `""`          | Contentful space ID                          |
| `CONTENTFUL_ENVIRONMENT`      | optional | `master`      | Contentful environment                       |
| `CONTENTFUL_CONTENT_TYPE_ID`  | optional | `article`     | Contentful content type ID                   |
| `ARTICLE_PUBLISHER_MODE`      | optional | `legacy`      | `legacy` or `mcp`                            |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | optional | `""`          | Service account for Google Docs export + GA4 |
| `GOOGLE_DOCS_FOLDER_ID`       | optional | `""`          | Target Drive folder for Google Docs exports  |
| `GA4_PROPERTY_ID`             | optional | `""`          | Google Analytics 4 property ID               |
| `TOGETHER_API_KEY`            | optional | `""`          | Alternative image generation                 |
| `CEREBRAS_API_KEY`            | optional | `""`          | Cerebras inference                           |
| `PERPLEXITY_API_KEY`          | optional | `""`          | Perplexity researcher                        |
| `SENTRY_DSN`                  | optional | `""`          | Error tracking — warns if missing            |
| `POSTHOG_KEY`                 | optional | `""`          | Server-side pipeline analytics               |
| `POSTHOG_HOST`                | optional | `""`          | PostHog ingest host                          |
| `AXIOM_TOKEN`                 | optional | `""`          | Structured logging / OpenTelemetry traces    |
| `AXIOM_DATASET`               | optional | `""`          | Axiom dataset name                           |
| `AHREFS_API_KEY`              | optional | `""`          | SEO enrichment (stub)                        |
| `MOZ_API_KEY`                 | optional | `""`          | SEO enrichment (stub)                        |
| `SEMRUSH_API_KEY`             | optional | `""`          | SEO enrichment (stub)                        |

### Build & Deploy

Railway build command:

```bash
bun run build
# compiles: bun build --compile --minify-whitespace --minify-syntax --target bun --outfile server src/index.ts
```

Railway start command:

```bash
./server
```

---

## Web (Vercel)

### Environment Variables

| Variable                            | Required | Description                                              |
| ----------------------------------- | -------- | -------------------------------------------------------- |
| `DATABASE_URL`                      | **yes**  | Postgres connection string (auth + brand config)         |
| `GOOGLE_CLIENT_ID`                  | **yes**  | Google OAuth client ID                                   |
| `GOOGLE_CLIENT_SECRET`              | **yes**  | Google OAuth client secret                               |
| `BETTER_AUTH_SECRET`                | **yes**  | Random secret for session signing — never use dev value  |
| `NEXT_PUBLIC_BETTER_AUTH_URL`       | **yes**  | Full URL of the web app (e.g. `https://app.example.com`) |
| `NEXT_PUBLIC_API_CLIENT_URL`        | **yes**  | Full URL of the backend (e.g. `https://api.example.com`) |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | **yes**  | Cloudinary cloud name for client uploads                 |
| `NEXT_PUBLIC_AXIOM_TOKEN`           | optional | Client-side Axiom token                                  |
| `NEXT_PUBLIC_AXIOM_DATASET`         | optional | Client-side Axiom dataset                                |
| `NEXT_PUBLIC_SENTRY_DSN`            | optional | Client-side Sentry DSN                                   |

### Build & Deploy

Vercel detects Next.js automatically. No custom build command needed.

Run the DB migration before first deploy (or from a Railway one-off job):

```bash
bun run --cwd apps/web db:push
```

Seed initial data (brand config defaults, roles):

```bash
bun run --cwd apps/web db:seed
```

---

## Nanoclaw (Railway)

### Environment Variables

| Variable           | Required | Default       | Description                                        |
| ------------------ | -------- | ------------- | -------------------------------------------------- |
| `NODE_ENV`         | no       | `development` | Set to `production`                                |
| `PORT`             | no       | `3060`        | HTTP listen port                                   |
| `BACKEND_URL`      | **yes**  | —             | Backend base URL (e.g. `https://api.example.com`)  |
| `BACKEND_AUTH_KEY` | **yes**  | —             | Backend `API_AUTH_KEY` value for upstream calls    |
| `NANOCLAW_API_KEY` | **yes**  | —             | Guards all protected endpoints in production       |
| `WEBHOOK_SECRET`   | optional | `""`          | HMAC-SHA256 secret for verifying incoming webhooks |
| `CORS_ORIGINS`     | optional | `""`          | Comma-separated allowed origins                    |
| `SENTRY_DSN`       | optional | `""`          | Error tracking                                     |

### Build & Deploy

Railway build command:

```bash
bun run build
```

Railway start command:

```bash
bun run start
```

---

## Initial Brand Configuration

After the first successful deploy:

1. Log in to the web app at your Vercel domain.
2. Navigate to **Admin → Brand** (`/admin/brand`).
3. Fill in at minimum: brand name, brand URL, voice/tone, and target audience.
4. Add editorial guidelines, banned words, and required terminology as markdown / comma-separated lists.
5. Configure schema.org Organization fields if publishing structured data.
6. Set intro formula character limits and assessment rubric weights to match your editorial standards.
7. Click **Save** — the backend cache refreshes immediately, no restart required.

---

## Production Smoke Tests

Run after every deploy to confirm the stack is healthy.

```bash
# Backend health
curl -sf https://<backend>/health

# Nanoclaw health (also checks backend connectivity)
curl -sf https://<nanoclaw>/health

# Nanoclaw capabilities (no auth required)
curl -sf https://<nanoclaw>/capabilities

# Brand config endpoint (requires API key)
curl -sf https://<backend>/brand-config \
  -H "Authorization: Bearer $API_AUTH_KEY"

# Trigger a test pipeline (requires Nanoclaw key)
curl -X POST https://<nanoclaw>/generate \
  -H "Authorization: Bearer $NANOCLAW_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"topic": "smoke test article", "autoApprove": false}'
```

Post-deploy verification checklist:

- [ ] `GET /health` returns `200` on backend and nanoclaw
- [ ] `GET /capabilities` returns the public contract without auth
- [ ] Web app loads and Google OAuth sign-in completes without error
- [ ] Brand config loads correctly at `/admin/brand`
- [ ] `POST /generate` returns `awaiting_approval` when `autoApprove: false`
- [ ] `POST /generate` auto-runs when `autoApprove` is omitted or `true`
- [ ] WebSocket connection is live (workflow status updates appear in real time in the UI)
- [ ] Sentry events arrive in both backend and web projects after triggering a test error
- [ ] Cloudinary image uploads succeed during article generation
