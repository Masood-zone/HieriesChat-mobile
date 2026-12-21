# Updates

## v0.5.0 — Images survive NVIDIA outages (2026-12-21)

### Fixed
- "503 content safety screening is temporarily unavailable" (NVIDIA's image safety check being down) no longer loses the image:
  - transient failures (429, 5xx, timeouts) are retried up to 3 times per model with backoff; the reply shows "NVIDIA's image safety check was unavailable, trying again…"
  - then backup vision models are tried: `NVIDIA_VISION_FALLBACKS`, or vision models found in the key's `/v1/models` list
  - if NVIDIA can't read the image at all, the text read from it on the device (Tesseract OCR, started when the image is attached) is used, so textbook pages, worksheets and slides still get answered
- Failures show a plain notice on the message ("Only the text in this image was read" / "Couldn't see this image … send it again in a minute") instead of the raw API error, and the reply model is told not to invent the image's contents

### Verified
- Lint, type-check and `next build` pass
- Mock NIM returning NVIDIA's exact 503: main model down → backup model answered (5.6 s); one-off 503 → retry succeeded (2.5 s); every model down → on-device text used for a text image, clear "Couldn't see this image" notice for a photo (13 s)

## v0.4.0 — Any number of documents, no file size limit, 20 images (2026-12-21)

### Changed
- Documents are now read on the device, in memory, instead of being uploaded: no server storage, and no upload size limit (only what the device can hold). The "up to 20 MB" label is gone; the Documents page shows the file's size and word count
- Chat accepts any number of documents (PDF, DOCX and text formats: TXT, MD, CSV, JSON, HTML, code…) and up to 20 images per message (was 4); images are read four at a time with "Reading images… n of 20" progress
- The AI now sees the passages relevant to each question from anywhere in a long document, not just its first 12 000 characters

### Removed
- `services/ai/document-store.ts` (server memory cache, unreliable across serverless instances) and `services/ai/document-parse.ts`; `/api/documents/analyze` and `/api/documents/chat` take JSON excerpts instead of a file / documentId

### Verified
- Lint, type-check and `next build` pass
- Browser test at 390×844 with a mock NIM: a 24 MB text file, a 60-page PDF and a DOCX read on the device in under 1 s; a fact buried deep in the 24 MB file reached the model; 22 images attached → 20 kept, read with at most 4 in flight, request 3.1 MB; Documents page analysed the 24 MB file and answered from the right passage

## v0.3.0 — Images in chat (2026-12-21)

### Added
- Attach up to 4 photos or images per message (camera or gallery), with thumbnails in the composer and the thread; send an image with no text and it is explained
- Image understanding on every model: a vision model reads each image into study notes (transcription, LaTeX equations, diagrams, charts, tables), saved with the message; "What the AI saw" shows them
- "Reading image…" progress while images are read; "Sees images" tag in the model picker
- `ChatMessage.attachments` (thumbnails only), migration `20261221160000_chat_message_attachments`; optional `NVIDIA_VISION_MODEL`

### Fixed
- NVIDIA NIM image upload failures: images are shrunk in the browser under NIM's ~180 KB inline limit (no NVCF asset upload), sent as JPEG data URLs, one image per request; history and Regenerate reuse the saved notes instead of re-uploading

### Verified
- `pnpm lint`, type-check and `next build` pass
- End-to-end at 390×844 against a mock NIM: a 33 MB 4000×3000 PNG left the browser as a ~146 KB JPEG; every request carried at most one image ≤ 180 KB; reload keeps thumbnails and notes; Regenerate and a text-only follow-up send no image; an oversized image gets a 400

## v0.2.0 — Consistency & polish pass (2026-12-21)

### Fixed
- Brand: last "HeireisChat" leftover in the dashboard header renamed to "HieriesChat"
- Dashboard "Recent" is now real: recent chats and research topics merged newest-first (top 8), with loading/error/empty states
- Research detail and Documents pages render assistant replies (and the document AI analysis) as Markdown instead of raw text
- Research topics list: adding a message now bumps the topic's `updatedAt` (list re-sorts), and the preview shows the latest message, not the first
- Documents chat: reuses the shared `readChatStream` SSE reader; API errors report the real message; the upstream request honours the client's abort signal
- Generate page: "Copy markdown" uses the shared `copyText` with a "Copied" confirmation
- Viewport: auth/landing pages use `min-h-dvh` instead of a fixed `min-h-[884px]`
- Copy: landing and Settings no longer claim the user brings an API key (AI runs server-side on NVIDIA NIM)

### Removed
- Dead code: `answerQuestionAboutDocument`, `deleteDocument`, `updateTopicSummary`, unused `signInWithEmailAndPassword`/`signUpWithEmailAndPassword`/`useSession`, duplicate `timeAgo`/`truncate` helpers (now `formatRelativeTime`/`truncateText` from `lib/utils`)

### Verified
- `pnpm build` (type-check + production build) and `pnpm lint` pass

## v0.1.0 — Initial release (2026-12-20)

### Added
- Next.js 16 App Router + TypeScript + Tailwind CSS v4 (Turbopack), pnpm
- HeireisChat → HieriesChat design system: warm paper `#FBF9F4`, Deep Navy `#14213D`, Muted Gold `#B8963E`, sheet `#F5F1E6`, border `#E6E0D0`; Space Grotesk / Inter / JetBrains Mono fonts
- Auth: Better Auth (email/password) + Prisma adapter → PostgreSQL, session cookies (7-day expiry)
- Social OAuth: Continue with Google and Continue with GitHub (`POST /api/auth/sign-in/social`)
- Data model: User/Session/Account/Verification + Topic/Message/GeneratedDocument
- AI layer: streaming chat via NVIDIA NIM (OpenAI-compatible API), document Q&A, document generation
- Documents: in-memory PDF (`unpdf`) / DOCX (`mammoth`) parsing + Q&A, no file persistence
- Pages: landing, login, register, dashboard (home), research, chat (streaming), documents, generate, settings
- 44px min touch targets, light-mode only, 390×844 mobile viewport, bottom-weighted controls
- `.env.example`, `README.md`, `HIERIES.md`, `UPDATES.md`

### Fixed
- Renamed brand from HeireisChat to HieriesChat across all visible copy, docs, and config

### Verified
- `pnpm build` (type-check + production build) passes
- `pnpm lint` clean
