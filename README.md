# HeyHomex Next + Nest Platform

Independent Next.js and NestJS reviewer build based on the original HeyHomeX Nuxt/Vue product.

## Source boundary

The original project is maintained separately. This repository contains the reviewer application, API, migrations, tests and fictional seed data. Reference assets and internal source notes are kept in the local checkout. A fresh clone needs authorized replacements to display the media, fonts, icons or fixtures that reference those assets.

## Target stack

- Next.js App Router, React, TypeScript, Tailwind CSS
- NestJS REST API
- Prisma ORM and PostgreSQL
- Server-owned HttpOnly sessions with role-based access
- Jest unit/PostgreSQL E2E suites and in-app Browser desktop/mobile SQA

See [the conversion plan](docs/conversion-plan.md).

## Implemented application surfaces

- Public home/search, legal pages, secure email registration and OTP verification, password reset, Google OAuth adapter boundary and honest provider-disabled states
- Kama'aina, Military and Investor onboarding/workspaces, property and video map/list discovery, favorites, agents/inquiries, notifications, profiles and subscriptions
- Explainable persisted lifestyle reports with subscription access, per-role daily limits, same-day caching, comparable homes, recommended media and advertiser reuse
- Agent dashboard, leads, listings, calendar, profile and notification workflows
- Advertiser campaign lifecycle, placement/video attachments, reviewer funding, ledger, approval and reporting
- Admin/CMS role and user management, reference data, content, onboarding questions, billing, advertising, videos, menus, settings and PostgreSQL-backed analytics

Third-party Google Maps/Places, Google OAuth/Calendar and live payment credentials are intentionally optional. The local reviewer environment exposes provider status honestly and never presents fictional external results as verified.

## Local setup

Prerequisites: Node.js 22, pnpm 10+, Docker Desktop.

1. Copy `.env.example` to `.env`, `apps/api/.env.example` to `apps/api/.env`, and `apps/web/.env.example` to `apps/web/.env.local`.
2. Set a local `POSTGRES_PASSWORD` in the root `.env`. Set `DATABASE_URL` in `apps/api/.env` to `postgresql://<user>:<url-encoded-password>@localhost:<port>/<database>?schema=public` using the values from the root file. Set `JWT_SECRET` in `apps/api/.env` to a separate randomly generated secret.
3. Start PostgreSQL: `docker compose up -d postgres`.
4. Install packages: `pnpm install`.
5. Apply the 35 migrations: `pnpm --filter @heyhomex/api prisma:deploy`.
6. Load fictional reviewer records: `pnpm --filter @heyhomex/api prisma:seed`.
7. Run API and web together: `pnpm dev`.

The web app runs at `http://localhost:3000`, the API at `http://localhost:4000/api`, and Swagger at `http://localhost:4000/api/docs`. From the public access modal, choose **Reviewer** to open a seeded role workspace without credentials.

## Public reviewer deployment

See [Reviewer workspace access](docs/REVIEWER-ACCESS.md) for the six roles, their landing paths and how to switch workspaces.

- Web: `https://heyhomex-next-nest-platform.vercel.app`
- API health: `https://heyhomex-next-nest-api.vercel.app/api/health`
- Hosting: Vercel production deployments backed by a Vercel-managed Neon PostgreSQL database

The public web app proxies API requests through its server-side BFF. Reviewer access creates a Secure, HttpOnly, SameSite=Lax session cookie; the browser never receives the backend URL or stores the JWT in client-side storage. All public reviewer accounts and content use fictional seeded data.

## Quality gates

```text
pnpm lint
pnpm typecheck
pnpm build
pnpm --filter @heyhomex/api test -- --runInBand
pnpm --filter @heyhomex/api exec jest --config ./test/jest-e2e.json --runInBand
```

The current verified baseline passes 4 unit tests and 116 PostgreSQL E2E tests across 35 suites. The production Next.js build exposes 92 rendered routes/pages, and the final browser pass covers desktop and mobile role workflows with browser-console checks.
