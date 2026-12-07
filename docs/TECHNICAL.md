# Hometown Hub - Technical Documentation

## 1. Architecture

```mermaid
flowchart LR
    B["Browser<br/>React 19 SPA"] -- "HTTPS /api/v1 (JSON, httpOnly cookie)" --> P["Vercel edge<br/>static + rewrites"]
    P -- "proxy /api, /uploads" --> A["Express 5 API<br/>Render / AWS / Docker"]
    A --> M[("MongoDB Atlas")]
    A --> C["Cloudinary<br/>(optional image CDN)"]
    A --> U["Local /uploads<br/>(fallback storage)"]
```

```
[ React SPA on Vercel ] --/api rewrite--> [ Express API ] --> [ MongoDB Atlas ]
         |                                       |--> [ Cloudinary (images) ]
         +-- httpOnly JWT cookie (first-party)   +--> [ Notifications collection ]
```

- The **client** is a single-page app built by Vite. On Vercel, `vercel.json` rewrites `/api/*` and `/uploads/*` to the API, so the browser only ever talks to one origin and the auth cookie stays first-party (no third-party cookie problems in Safari or Chrome).
- The **API** is stateless (JWT), so it scales horizontally. Every post, event and membership is keyed by `communityId`.
- **Single-service option:** the API can also serve the built client (`SERVE_CLIENT=true`). The root `Dockerfile` builds exactly that image.

### Request lifecycle

`helmet` → `cors` (whitelist) → `compression` → JSON/cookie parsing → `/uploads` static → rate limiter → `sanitize` (strips `$` and `.` keys) → `authenticate` (reads cookie or Bearer token, attaches `req.user`, updates `lastActiveAt` at most every 5 minutes) → route: `requireAuth` / `requirePlatformAdmin` → `multer` (when multipart) → `validate` (Zod) → controller → `{ success, data, meta }` → `errorHandler` (maps Zod, Mongoose, Multer, duplicate key and JWT errors to friendly messages).

## 2. Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, TanStack Query 5, Framer Motion, Axios, Recharts, Sonner, Lucide icons, date-fns, Fraunces + Plus Jakarta Sans (self-hosted) |
| Backend | Node.js 20.19+ / 22, Express 5, Mongoose 9, Zod 4, jsonwebtoken, bcryptjs, multer, Cloudinary SDK, helmet, cors, express-rate-limit, compression, morgan |
| Database | MongoDB 7 (Atlas in production) |
| Testing | Vitest 4, Supertest, mongodb-memory-server (404 integration tests) |
| Deployment | Vercel (client), Render (API, `render.yaml`), Docker / docker-compose (single image) |

## 3. Project structure

```
HomeTown_Hub/
├── client/                      React app
│   ├── src/
│   │   ├── api/index.js         every API call + react-query keys
│   │   ├── components/
│   │   │   ├── ui/              design system (Button, Input, Modal, Tabs, Avatar, Skeleton, ...)
│   │   │   ├── layout/          NotificationBell, NotificationIcon
│   │   │   ├── posts/           PostCard, PostComposer, CommentSection, QuickPostModal
│   │   │   ├── community/       CommunityCard, JoinButton
│   │   │   ├── events/          EventCard, RsvpButton, EventDateBadge
│   │   │   ├── admin/           admin widgets
│   │   │   └── landing/         landing page sections
│   │   ├── context/             AuthContext, ThemeContext
│   │   ├── hooks/               useDebounce, useInfiniteSentinel, useCommunity, ...
│   │   ├── layouts/             MainLayout, AdminLayout
│   │   ├── lib/                 axios instance, cache helpers, formatters
│   │   ├── pages/               one file per route
│   │   └── routes/guards.jsx    ProtectedRoute, GuestRoute, AdminRoute
│   └── vercel.json
├── server/                      Express API
│   ├── src/
│   │   ├── config/              env, db, cloudinary
│   │   ├── controllers/         auth, user, community, membership, post, comment, event, notification, report, admin, public
│   │   ├── middleware/          auth, validate, upload, sanitize, rateLimit, errorHandler
│   │   ├── models/              User, Community, Membership, Post, Comment, Event, Notification, Report, Category
│   │   ├── routes/              one router per domain (full paths under /api/v1)
│   │   ├── services/            access (permissions), serializers, notificationService, uploadService
│   │   ├── validators/          Zod schemas per domain
│   │   ├── seed/                demo data
│   │   ├── app.js               Express app factory
│   │   └── server.js            entry point (DB connect, graceful shutdown)
│   └── tests/                   integration tests
├── docs/                        PRD, technical docs, API contract, Postman collection, screenshots
├── Dockerfile, docker-compose.yml, render.yaml
└── README.md
```

## 4. Data model

```mermaid
erDiagram
    USER ||--o{ MEMBERSHIP : has
    COMMUNITY ||--o{ MEMBERSHIP : has
    USER ||--o{ COMMUNITY : requests
    COMMUNITY ||--o{ POST : contains
    USER ||--o{ POST : writes
    POST ||--o{ COMMENT : has
    USER ||--o{ COMMENT : writes
    COMMUNITY ||--o{ EVENT : hosts
    USER }o--o{ EVENT : attends
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ REPORT : files
```

| Collection | Key fields | Indexes |
|---|---|---|
| **User** | name, email (unique), passwordHash (hidden), avatarUrl, coverUrl, bio, hometown {village, city, district, state, country}, currentCity, role (`user` / `platform_admin`), status (`active` / `suspended`), onboarded, lastActiveAt | email unique, role, status, lastActiveAt, createdAt, text {name, email} |
| **Community** | name, slug (unique), description, coverImageUrl, location, category, tags[], rules[], privacy (`public` / `approval_required`), status (`pending` / `approved` / `rejected`), rejectionReason, createdBy, memberCount, postCount, lastActivityAt | slug unique, {status, memberCount}, {state, city}, weighted text index |
| **Membership** | user, community, role (`member` / `moderator` / `admin`), status (`pending` / `approved` / `rejected` / `banned`), joinedAt, requestedAt | {user, community} unique, {community, status, role}, {status, joinedAt} |
| **Post** | community, author, type (`post` / `announcement`), content, images[], tags[], category, likes[], likeCount, commentCount, shareCount, isPinned, isHidden, editedAt | {community, isPinned, createdAt}, {author, createdAt}, createdAt |
| **Comment** | post, community, author, content, isHidden | {post, createdAt}, createdAt |
| **Event** | community, createdBy, title, description, coverImageUrl, venue, isOnline, meetingLink, startDateTime, endDateTime, capacity (0 = unlimited), attendees[], attendeeCount, status | {community, startDateTime}, {startDateTime, status}, {attendees, startDateTime} |
| **Notification** | recipient, actor, type (like, comment, join_request, join_approved, join_rejected, role_changed, membership_removed, new_event, event_updated, event_cancelled, announcement, community_approved, community_rejected, report_resolved), refModel, refId, link, message, isRead | {recipient, isRead, createdAt}, TTL 120 days |
| **Report** | reporter, targetType, targetId, community, reason, details, status, resolution, resolvedBy, resolvedAt | {status, createdAt}, partial unique {reporter, targetType, targetId} while open |
| **Category** | name, slug, type (`community` / `post`), description, icon, isActive | {type, slug} unique |

**Consistency:** counters (`likeCount`, `commentCount`, `attendeeCount`, `memberCount`, `postCount`) are changed with atomic `$inc` together with conditional filters (`likes: { $ne: userId }`, capacity checks with `$expr`), so concurrent likes or RSVPs can never double count or overbook. Tests fire concurrent requests to prove it.

## 5. Permissions

Implemented in `server/src/services/access.js` and reused by every controller.

| Check | Rule |
|---|---|
| View a community's posts/events | Public approved community: any logged-in user. Approval-required: approved members. Pending/rejected: creator and platform admin. Banned: never |
| Post, comment, like, RSVP, create event | Approved member of an approved community (or platform admin) |
| Moderate (pin, hide, delete others' content, approve requests, ban) | Approved moderator or admin of that community, or platform admin |
| Change member roles | Community admin or platform admin; the last admin cannot be removed or demoted |
| Platform admin console | `role = platform_admin`, account active |

## 6. API reference

Base URL `/api/v1`. Full request/response shapes are in [API_CONTRACT.md](API_CONTRACT.md); a ready-to-run collection is in [Hometown_Hub.postman_collection.json](Hometown_Hub.postman_collection.json) (69 requests; "Log in" stores the token and created ids are saved automatically).

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET /auth/session`, `POST /auth/logout`, `PUT /auth/password` |
| Users | `GET /users/me/communities`, `GET /users/me/community-requests`, `PUT /users/me`, `GET /users/:id`, `GET /users/:id/posts` |
| Communities | `GET /communities`, `GET /communities/suggested`, `GET /communities/filters`, `POST /communities`, `GET /communities/:slug`, `PUT /communities/:id`, `POST /communities/:id/join`, `DELETE /communities/:id/leave`, `GET /communities/:id/members`, `PATCH /communities/:id/members/:userId`, `POST /communities/:id/members/bulk`, `GET /communities/:id/reports` |
| Posts | `GET /feed`, `GET/POST /communities/:id/posts`, `GET/PUT/DELETE /posts/:id`, `POST /posts/:id/like`, `POST /posts/:id/share`, `PATCH /posts/:id/pin`, `PATCH /posts/:id/hide`, `GET/POST /posts/:id/comments`, `DELETE /comments/:id`, `PATCH /comments/:id/hide` |
| Events | `GET /events`, `GET/POST /communities/:id/events`, `GET/PUT/DELETE /events/:id`, `POST /events/:id/rsvp`, `GET /events/:id/attendees` |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/:id` |
| Reports | `POST /reports`, `GET /reports/mine`, `PATCH /reports/:id` |
| Admin | `GET /admin/stats`, `GET/PATCH/DELETE /admin/communities[/:id]`, `GET/PATCH /admin/users[/:id]`, `GET/PATCH /admin/reports[/:id]`, `GET/POST/PUT/DELETE /admin/categories[/:id]` |
| Public | `GET /health`, `GET /categories`, `GET /stats/public` |

**Response envelope**

```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5, "hasMore": true } }
{ "success": false, "message": "Only approved members of this community can do that", "errors": [{ "field": "content", "message": "..." }] }
```

## 7. Security

- Passwords hashed with bcrypt (cost 10, fast enough for small hosts; older hashes are upgraded on the next login); login runs a dummy compare at the same cost for unknown emails so timing does not reveal registered addresses; one generic error message.
- JWT signed with `JWT_SECRET` (the server refuses to start in production without a secret of 32+ characters), stored in an `httpOnly`, `SameSite=Lax`, `Secure` (production) cookie. `Authorization: Bearer` is accepted for API tools.
- Tokens carry a token version (`tv`). Changing the password increments the user's `tokenVersion`, which revokes every token issued before it (other devices, copied Bearer tokens); the current session gets a fresh cookie and stays signed in. Logout only clears the cookie on that device (the endpoint is deliberately open so an expired or suspended session can always clear it). Tokens without a `tv` claim count as version 0.
- Every input is validated with Zod (lengths, enums, ObjectIds, URLs, dates). Unknown fields are stripped, so users cannot set `role`, `status` or counters. Error messages are written for people ("Page must be 1 or more", "City must be at most 80 characters"); malformed multipart bodies get a 400 instead of a 500.
- `$`/`.` keys removed from bodies and params to block NoSQL operator injection; regex searches are escaped.
- Rate limits: 600 requests / 15 min per IP for the API, 25 failed logins / 15 min per IP, 30 writes / min per signed-in account (per IP for guests). The client IP is read from `X-Forwarded-For` only for the number of proxies set in `TRUST_PROXY` (default 0), so clients cannot spoof it to dodge the limits.
- `helmet` security headers (CSP when serving the client), CORS restricted to `CLIENT_URL`, 1 MB JSON limit, images limited to JPG/PNG/WEBP/GIF at 5 MB and checked by file signature (a renamed HTML file is rejected). Missing `/uploads` files return a plain 404 with no server path. HSTS and the CSP `upgrade-insecure-requests` directive are sent only when cookies are secure (HTTPS), so a plain-HTTP Docker run still loads its assets.
- Demo mode (`DEMO_MODE=true`, set in `render.yaml`): the four seeded demo accounts (`admin@`, `priya@`, `kiran@`, `ravi@hometownhub.dev`) cannot change their password (`PUT /auth/password`), and a platform admin cannot suspend them or change their role (`PATCH /admin/users/:id`). Both return 403 "Demo accounts are protected so everyone can keep using them". Email is never editable through `PUT /users/me`.
- Suspended users are blocked on every authenticated route with 403 `code: ACCOUNT_SUSPENDED`; the client signs them out and explains why on the login page. Suspended users do not count as active.

## 8. Frontend notes

- **Data layer:** TanStack Query caches every request; infinite scrolling uses `useInfiniteQuery` with an IntersectionObserver sentinel. Likes and RSVPs update optimistically everywhere the item appears (`lib/cache.js`) and roll back on error.
- **Routing:** React Router data router (`createBrowserRouter`), so forms with unsaved changes (edit profile, community details, event form) ask before you leave. All pages are lazy loaded; guards redirect guests to login (keeping `?next=` through register and onboarding), send new users to onboarding, and keep non-admins out of `/admin` with a short notice.
- **Resilience:** an error boundary prevents blank screens (and reloads once if a new deploy replaced old chunks); every list has skeleton, empty and error states with retry; a 401 anywhere resets the session; a GET that times out (for example while a free-plan server wakes up) is retried once.
- **Design system:** "Hometown dusk" palette (terracotta, peacock teal, warm paper neutrals) defined as Tailwind 4 theme tokens with semantic light/dark variables; Fraunces display type with Plus Jakarta Sans body; reduced-motion respected.

## 9. Local setup

Prerequisites: Node.js 20.19+ or 22 (LTS recommended) and MongoDB (local, Docker or an Atlas connection string).

```bash
npm run install:all                     # installs root, server and client
cp server/.env.example server/.env      # adjust MONGO_URI if needed
cp client/.env.example client/.env
npm run seed                            # demo data
npm run dev                             # API on :5000, web on :5173 (Vite proxies /api)
npm test                                # 404 API integration tests (in-memory MongoDB)
```

Or with Docker only: create a `.env` file next to `docker-compose.yml` containing `JWT_SECRET=<32+ random characters>`, run `docker compose up --build` (it waits for MongoDB to be healthy), then `docker compose exec app node src/seed/seed.js --force`, and open http://localhost:5000.

## 10. Environment variables

**server/.env**

| Variable | Required | Description |
|---|---|---|
| `PORT` | no | Default 5000 |
| `NODE_ENV` | yes in prod | `production` enables secure cookies and hides error details |
| `MONGO_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes in prod | Random string, 32+ characters |
| `JWT_EXPIRES_IN` | no | Default `7d` |
| `CLIENT_URL` | yes in prod | Frontend origin(s), comma separated (CORS + share links) |
| `COOKIE_SAMESITE` | no | `lax` (default). Use `none` with `COOKIE_SECURE=true` only for a cross-site API without a proxy |
| `COOKIE_SECURE` | no | Defaults to true in production |
| `TRUST_PROXY` | no | Number of reverse proxies in front of the API. Default `0` (exposed directly: `docker run -p`, docker compose, bare VM). `1` behind a single load balancer (Render called directly, App Runner, Elastic Beanstalk, Fly.io, Railway). `2` for Option A (Vercel rewrite, then Render's load balancer). Never set it higher than the real hop count: the extra hops would be read from the client-controlled `X-Forwarded-For` header |
| `APP_TIMEZONE` | no | IANA time zone used for "today" and the daily buckets on the admin dashboard. Default `Asia/Kolkata`; the server refuses to start with an invalid zone |
| `DEMO_MODE` | no | `true` protects the seeded demo accounts from password, status and role changes (public demo). Default `false` |
| `SERVE_CLIENT` | no | `true` to serve `client/dist` from the API |
| `PUBLIC_URL` | no | Absolute base for locally stored upload URLs |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | recommended in prod | Image hosting; without them images go to `server/uploads` |

**client/.env**

| Variable | Description |
|---|---|
| `VITE_API_URL` | Default `/api/v1` (proxied). Absolute URL only for a cross-site API |

## 11. Deployment

### Option A: Vercel (client) + Render (API) + MongoDB Atlas (recommended)

1. **MongoDB Atlas:** create a free cluster, a database user, and allow network access (`0.0.0.0/0` for Render). Copy the connection string.
2. **Cloudinary (recommended):** create a free account and copy the cloud name, API key and secret. Render's disk is temporary, so local uploads would be lost on redeploy.
3. **Render:** New → Blueprint → select the repo (uses `render.yaml`). Set `MONGO_URI`, `CLIENT_URL` (your Vercel URL, e.g. `https://hometown-hub.vercel.app`) and the Cloudinary keys. `JWT_SECRET` is generated automatically, and the blueprint sets `TRUST_PROXY=2` and `DEMO_MODE=true`. Wait for the health check on `/api/v1/health`.
   - Why `TRUST_PROXY=2`: requests pass through two proxies, the Vercel rewrite and then Render's load balancer, and each appends to `X-Forwarded-For`. With only 1 trusted hop, `req.ip` would be Vercel's edge address, so every user behind the same edge would share one rate-limit bucket. If browsers call the Render URL directly (no Vercel rewrite), use `1` instead, otherwise a client could spoof `X-Forwarded-For` there. To confirm the hop count on your deployment, log `req.ips` once and check that the real client address is the entry `TRUST_PROXY` selects.
4. **Seed the demo data:** Render's free plan has no shell, so seed from your own machine against Atlas: `cd server && MONGO_URI="<your Atlas connection string>" npm run seed`. This wipes and refills that database with the demo accounts listed in the README.
   - **Free plan cold starts:** a free Render service sleeps after 15 minutes without traffic and takes about a minute to wake. Open `https://<your-render-url>/api/v1/health` once before a demo; the app also retries a timed-out request once.
5. **Vercel:** import the repo, set the root directory to `client`. In `client/vercel.json` replace `https://hometown-hub-api.onrender.com` with your Render URL. Deploy. No client env vars are needed.
6. Open the Vercel URL and log in with a demo account.

### Option B: one Docker image (AWS App Runner, Elastic Beanstalk, Railway, Fly.io, any VM)

```bash
docker build -t hometown-hub .
docker run -p 5000:5000 -e NODE_ENV=production -e MONGO_URI=... -e JWT_SECRET=... -e CLIENT_URL=https://your-domain hometown-hub
```

Add `-e TRUST_PROXY=1` when the platform puts a load balancer in front of the container (App Runner, Elastic Beanstalk, Fly.io, Railway). Leave it unset on a bare VM that exposes port 5000 directly. Without HTTPS (for example `http://<vm-ip>:5000`), also set `-e COOKIE_SECURE=false`; HSTS and `upgrade-insecure-requests` are then left out.

The image builds the client, serves it from Express with a strict CSP, runs as a non-root user, and has a health check.

### Production checklist

- [ ] `NODE_ENV=production`, strong `JWT_SECRET`, `CLIENT_URL` set to the real frontend origin
- [ ] `TRUST_PROXY` matches the real number of proxies (0 direct, 1 single load balancer, 2 Vercel + Render)
- [ ] `DEMO_MODE=true` on a public demo with the seeded accounts
- [ ] Atlas network access configured; database user with least privilege
- [ ] Cloudinary configured for persistent images
- [ ] `vercel.json` rewrite points at the deployed API
- [ ] `/api/v1/health` returns `db: connected`

## 12. Testing

`npm test` runs 404 integration tests across 15 files against an in-memory MongoDB (each file gets a fresh database). They cover every endpoint's success path, authentication (401), authorisation (403), validation (400), not-found (404) and conflict (409) cases, multipart uploads, concurrency of likes and RSVPs, counter integrity, notification side effects, and NoSQL-injection attempts.
