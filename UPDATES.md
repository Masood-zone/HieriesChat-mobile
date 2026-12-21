# Updates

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
