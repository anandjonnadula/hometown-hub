# Hometown Hub - Build Plan and Status

This plan turned `Hometown_Hub_Project_Guide.md` into a working, deployment-ready product.
Each phase ended with a verification step before the next one started. **All phases are complete.**

## Stack

| Layer | Choice |
|---|---|
| Frontend | React 19 + Vite + React Router 7 + Tailwind CSS v4 |
| Data/UX | TanStack Query (caching, infinite feeds, optimistic likes/RSVPs), Axios, Framer Motion, Lucide icons, Sonner toasts, Recharts |
| Backend | Node.js + Express 5 (ES modules) |
| Database | MongoDB + Mongoose (Atlas in production, local in development) |
| Auth | JWT in an httpOnly cookie (Bearer header also accepted), bcrypt, token versioning |
| Validation | Zod schemas on every input |
| Images | Cloudinary when configured, local `/uploads` fallback |
| Security | helmet, CORS whitelist, rate limiting, NoSQL-injection sanitising, role middleware |
| Tests | Vitest + Supertest against an in-memory MongoDB |
| Deploy | Vercel (client, API proxied so cookies stay first-party) + Render (API), or one Docker image |

## Phases

| Phase | Scope | Verification | Status |
|---|---|---|---|
| 0. Foundation | Monorepo, API contract, env config, 9 Mongoose models with indexes, middleware, permission helpers, serializers, notification and upload services, test harness | App boots; harness test passes | Done |
| 1. Backend features | Auth, users, communities and membership, posts and comments, events, notifications, reports, platform admin, public stats, seed data | 282 integration tests passing at the end of the phase | Done |
| 2. Frontend foundation | Design system (light/dark tokens, fonts, motion), UI kit, API layer, auth context, route guards, app shell with mobile bottom bar and quick post | Production build | Done |
| 3. Frontend pages | Landing, auth, onboarding, home feed, explore, community wizard, community pages, moderation, events, posts, profile, settings, notifications, admin console | Production build per area | Done |
| 4. Hardening | Five-lens review (contract, frontend state, security, backend logic, UX) with adversarial verification: 23 confirmed defects, all fixed | 323 tests passing; clean production build; browser pass across all roles, mobile and dark mode with no app errors | Done |
| 5. Ship | Deployment configs (Vercel, Render, Docker, CI), env templates, README with screenshots, PRD, technical docs, Postman collection, image credits | End-to-end run of the production build served by the API | Done |
| 6. Verification and hardening | Every requirement in the brief turned into an 86-item checklist and verified with live API calls, browser runs and code review, each verdict challenged by a second reviewer; about 70 issues found and fixed (moderation menu clipping, header blur, share links, event counts, bulk approvals, upload hardening, accessibility, docs) | 404 tests passing; clean production build; end-to-end browser walkthrough and route sweep with no app errors. See [REQUIREMENTS_CHECKLIST.md](REQUIREMENTS_CHECKLIST.md) | Done |
