# Updates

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
