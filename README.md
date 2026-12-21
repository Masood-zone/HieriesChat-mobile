# HieriesCode Platform

A Vercel-hosted web platform for learners: research topics, AI help, document upload + Q&A, and AI-assisted document generation.

## Stack

- Next.js 16 App Router + TypeScript + Tailwind CSS v4
- Better Auth (email/password) + Prisma adapter → PostgreSQL
- NVIDIA NIM (OpenAI-compatible API) for streaming AI chat
- Documents read in the browser, in memory (no upload, no size limit): `unpdf` (PDF), `mammoth` (DOCX), text files; only the passages relevant to each question go to the AI

## Getting started

```bash
# 1. Install dependencies
pnpm install

# 2. Copy env and fill in real values
cp .env.example .env.local

# 3. Generate Prisma client
pnpm dlx prisma generate

# 4. Run migrations (once DATABASE_URL is set)
pnpm dlx prisma migrate dev --name init

# 5. Start dev server
pnpm dev
```

## Environment variables

See `.env.example`. Required:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Auth base URL (e.g. `http://localhost:3000`) |
| `NEXT_PUBLIC_BETTER_AUTH_URL` | Public auth URL for the client |
| `NVIDIA_API_KEY` | From build.nvidia.com |

## Project structure

```
app/               # Next.js App Router pages + route handlers
components/ui/     # shadcn-style primitives (button, input, textarea)
lib/               # prisma, auth, auth-client, nvidia, utils
services/ai/       # chat streaming, image reading, document Q&A, generation
services/research/ # topic & message CRUD
types/             # per-feature TypeScript types
prisma/            # schema.prisma
public/brand/      # logo placeholder
```

Design is applied from `heireischat_design_system.md` (warm paper surfaces `#FBF9F4`, Deep Navy `#14213D`, Muted Gold `#B8963E`, Space Grotesk / Inter / JetBrains Mono).

## Scripts

- `pnpm dev` — dev server (Turbopack)
- `pnpm build` — production build + type-check
- `pnpm lint` — ESLint

## Deploy

Connect the repo to Vercel, add the env vars in the project settings, and deploy. Set `NEXT_PUBLIC_BETTER_AUTH_URL` to your production URL.
