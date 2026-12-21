# HieriesCode Platform — project notes

## Goal
Vercel-hosted web platform for learners: research topics, AI help, document upload + Q&A, AI-assisted document generation.

## Stack
- Next.js 16 App Router + TypeScript + Tailwind CSS v4
- Better Auth (email/password + Google & GitHub OAuth) + Prisma adapter → PostgreSQL
- NVIDIA NIM (OpenAI-compatible API)
- Document parsing in-memory only (no storage): unpdf (PDF), mammoth (DOCX); parsed text cached 30 min in `services/ai/document-store.ts` for doc chat
- Document generation: multiple topics per request, default output Word (.docx) + PDF; chat supports search mode, research-mode saving, and document attachments
- Chat (Claude-style): saved conversations (`Conversation`/`ChatMessage`), a model picker (one model per chat, switch any time; each reply records its model), Markdown replies (react-markdown + remark-gfm + rehype-highlight, raw HTML skipped)

## Images in chat (learning & research)
- Attach (+) takes PDF/DOCX/TXT or up to 4 images (camera or gallery). `lib/image-compress.ts` shrinks each in the browser to a JPEG data URL ≤ 170 000 chars (long edge ≤ 1600 px, quality then size stepped down) plus a ≤ 30 KB thumbnail. NIM's hosted API refuses inline base64 images over ~180 KB (it then wants an NVCF asset upload); staying under it means the Assets API is never needed. `/api/chat` refuses anything over 180 000 chars with a clear 400.
- `services/ai/vision.ts` reads each image once, **one image per request**, with the vision model (`DEFAULT_VISION_MODEL` in `lib/models.ts`, override `NVIDIA_VISION_MODEL`) into study notes: transcription (equations in LaTeX), diagrams/charts/tables, key concepts, `[unclear]` marks. A failed read becomes a short note; the message still goes through.
- The notes are saved inside the user message as `<image-notes>` blocks (`lib/image-notes.ts`), so every model, text-only ones too, Regenerate and later turns work from text and the image is never re-sent. A `vision: true` model also gets the single image itself on the turn it is sent.
- `ChatMessage.attachments` (JSONB) keeps thumbnails only; full images are not stored. The UI hides the notes behind "What the AI saw".
- Images go with saved chats only (not the stateless `{ messages }` form Research uses).

## Structure
- `app/` — routes/pages (thin wiring only)
- `components/ui/` — UI primitives (button, input, textarea)
- `components/(auth|dashboard|...)` — feature component shells
- `lib/` — infra clients (prisma.ts, auth.tsx, auth-client.ts, nvidia.ts, email.tsx, utils.ts)
- `emails/` — React Email templates (verify, reset, password-changed, welcome); preview with `pnpm email:dev`
- `services/ai/*` — domain logic (chat streaming, document Q&A/analysis, generation, parsing, in-memory document store)
- `services/export/*` — markdown → .docx (docx pkg) and → .pdf (pdfkit, Helvetica only)
- `services/research/*` — topic/message CRUD
- `services/chat/conversations.ts` — chat history CRUD (owner-scoped)
- `lib/models.ts` — the chat model catalog (ids, labels, per-model sampling); the one place to change models
- `components/chat/*` — chat UI (chat-view, message-bubble, markdown, composer, model-picker, history-sheet, empty-state)
- `hooks/useChatStream.ts` — the single /api/chat SSE reader (chat and research)
- `types/*.ts` — per-feature types
- `prisma/schema.prisma` — data model

## Conventions
- Pages stay thin; route handlers validate with zod, check session, call services.
- Prisma queries live in services, never in route handlers/pages.
- Server-only code (prisma, secrets, services) is never imported from `"use client"` components.
- kebab-case file names; PascalCase React components; Next.js special files keep names.
- One Prisma client in `lib/prisma.ts`; one auth client in `lib/auth-client.ts`.
- `/api/chat` saves chat messages on the server (user message before streaming, reply at the end, partial reply on Stop); `{ messages }` without a conversation is the stateless form Research uses.
- Routes: `/chat` is a new chat, `/chat/[conversationId]` a saved one; the bottom-bar Chat tab links to the last-opened conversation (localStorage). Next keeps visited routes alive, so the `/chat` view resets itself when shown again.

## Commands (all via pnpm)
- `pnpm dev` — dev server
- `pnpm build` — production build + type-check
- `pnpm lint` — ESLint
- `pnpm email:dev` — React Email preview server (port 3002)
- `pnpm dlx prisma generate` — regenerate Prisma client
- `pnpm dlx prisma migrate dev --name <name>` — run a migration

## Env (`.env.local`, gitignored)
`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL`, `NVIDIA_API_KEY`
Optional: `NVIDIA_MODEL` (default model for document features), `NVIDIA_VISION_MODEL` (reads attached images; default: the catalog's vision model), `NVIDIA_BASE_URL` (another OpenAI-compatible server, e.g. a local mock for testing).
Email (SMTP, via nodemailer + React Email): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`.
Without `SMTP_HOST` in development, emails are printed to the terminal instead of sent.
Plus optional social OAuth: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`.
Providers are only registered when both keys are set (`lib/auth.ts` follows HieriesVault's pattern, incl. `nextCookies()`
plugin and account linking via `trustedProviders`). OAuth callback URLs must be registered in each provider console:
`<BETTER_AUTH_URL>/api/auth/callback/google` and `.../callback/github`; after sign-in users land on `/dashboard`.

## Design
Applied from `Downloads/Telegram Desktop/stitch_heireischat_mobile_ai/stitch_heireischat_mobile_ai/heireischat_design_system.md`
- Colors: background `#FBF9F4`, ink `#14213D`, gold `#B8963E`, sheet `#F5F1E6`, border `#E6E0D0`
- Fonts: Space Grotesk (headings), Inter (UI), JetBrains Mono (code/mono)
- Light-mode only, 390×844 mobile viewport, bottom-weighted controls, 44px min touch targets