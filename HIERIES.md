# HieriesCode Platform — project notes

## Goal
Vercel-hosted web platform for learners: research topics, AI help, document upload + Q&A, AI-assisted document generation.

## Stack
- Next.js 16 App Router + TypeScript + Tailwind CSS v4
- Better Auth (email/password + Google & GitHub OAuth) + Prisma adapter → PostgreSQL
- NVIDIA NIM (OpenAI-compatible API)
- Documents are read **in the browser, in memory** (`lib/document-reader.ts`: unpdf for PDF, mammoth for DOCX, streamed decoding for text files). Nothing is uploaded or stored, so there is no upload size limit (only the device's memory) and Vercel's 4.5 MB request limit never applies to the file. For each message `lib/document-search.ts` picks the relevant passages (chunk + keyword/IDF scoring, fair share per document, opening chunk always kept) within a budget (16 000 chars; 48 000 for long-context models; the server refuses over 60 000). The Documents page analysis gets the start plus samples from throughout the file.
- Chat takes any number of documents per conversation (kept until removed or a new chat).
- Document generation: multiple topics per request, default output Word (.docx) + PDF; chat supports search mode, research-mode saving, and document attachments
- Chat (Claude-style): saved conversations (`Conversation`/`ChatMessage`), a model picker (one model per chat, switch any time; each reply records its model), Markdown replies (react-markdown + remark-gfm + rehype-highlight, raw HTML skipped)

## Images in chat (learning & research)
- Attach (+) takes any number of documents and up to 20 images per message (camera or gallery). `lib/image-compress.ts` shrinks each in the browser to a JPEG data URL ≤ 170 000 chars (long edge ≤ 1600 px, quality then size stepped down) plus a ≤ 14 KB thumbnail (20 × 184 KB ≈ 3.7 MB keeps the request under Vercel's 4.5 MB body limit). NIM's hosted API refuses inline base64 images over ~180 KB (it then wants an NVCF asset upload); staying under it means the Assets API is never needed. `/api/chat` refuses anything over 180 000 chars with a clear 400.
- `services/ai/vision.ts` reads each image once, **one image per request**, four at a time (NIM rate limits), with the vision model (`DEFAULT_VISION_MODEL` in `lib/models.ts`, override `NVIDIA_VISION_MODEL`) into study notes: transcription (equations in LaTeX), diagrams/charts/tables, key concepts, `[unclear]` marks. NVIDIA screens each image with a content-safety model first, and that step fails on its own at times ("503 content safety screening is temporarily unavailable"). So a read is layered: (1) up to 3 tries per model with backoff on 429/5xx/timeouts (the user sees "…, trying again…"); (2) then the next vision model, from `NVIDIA_VISION_FALLBACKS` (comma list) or else discovered from the key's `/v1/models` (cached 1 h; safety/embedding/OCR models excluded); (3) if all fail, the text read from the image **on the device** (`lib/image-ocr.ts`, tesseract.js in a web worker, started on attach; worker + English data load from the jsDelivr CDN on first use). The thread shows "Only the text in this image was read" or "Couldn't see this image" instead of a raw error; the message still goes through.
- The notes are saved inside the user message as `<image-notes>` blocks (`lib/image-notes.ts`), so every model, text-only ones too, Regenerate and later turns work from text and the image is never re-sent. A `vision: true` model also gets the single image itself on the turn it is sent.
- `ChatMessage.attachments` (JSONB) keeps thumbnails only; full images are not stored. The UI hides the notes behind "What the AI saw".
- Images go with saved chats only (not the stateless `{ messages }` form Research uses).

## Structure
- `app/` — routes/pages (thin wiring only)
- `components/ui/` — UI primitives (button, input, textarea)
- `components/(auth|dashboard|...)` — feature component shells
- `lib/` — infra clients (prisma.ts, auth.tsx, auth-client.ts, nvidia.ts, email.tsx, utils.ts)
- `emails/` — React Email templates (verify, reset, password-changed, welcome); preview with `pnpm email:dev`
- `services/ai/*` — domain logic (chat streaming, image reading, document Q&A/analysis, generation)
- `lib/document-reader.ts`, `lib/document-search.ts` — in-browser document reading and passage selection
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
Optional: `NVIDIA_MODEL` (default model for document features), `NVIDIA_VISION_MODEL` (reads attached images; default: the catalog's vision model), `NVIDIA_VISION_FALLBACKS` (comma-separated backup vision models; default: discovered from `/v1/models`), `NVIDIA_BASE_URL` (another OpenAI-compatible server, e.g. a local mock for testing).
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