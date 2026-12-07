# Hometown Hub - Requirements Checklist

Every requirement in the project brief (`Hometown_Hub_Project_Guide.md`), its status, and where it is implemented.

**How this was verified (December 2026):** each item was checked against the running production build with real API calls, browser runs (desktop, phone, light and dark mode) and code review. A second reviewer then tried to disprove every verdict. Every issue found was fixed and checked again. The final run:
- 404 automated API tests pass.
- A 35-step browser walkthrough across all roles passes.
- A route sweep of every page as guest, member, community admin, platform admin, on mobile and in dark mode, shows no app errors.
- A live check of 28 server behaviours and 11 browser behaviours passes.

**Legend:** ✅ met · ☑️ met, with a documented choice (see the note) · ⏳ needs your action at deploy time

## Summary

| Area | Items | Status |
|---|---|---|
| Member features (U1-U9) | 9 | ✅ all met |
| Moderator / community admin features (M1-M6) | 6 | ✅ all met |
| Platform admin features (A1-A5) | 5 | ✅ all met |
| Non-functional requirements | 4 | ✅ all met |
| Data model, REST API, pages, flows | 41 | ✅ met (2 documented choices) |
| KPIs and dashboard | 7 | ✅ all met |
| Deliverables and submission checklist | 12 | ✅ met (live URL after you deploy; demo video optional) |

---

## 1. Member features (brief section 5.1)

| # | Requirement | Priority | Status | Where / how |
|---|---|---|---|---|
| U1 | Register and log in with email and password (JWT) | P0 | ✅ | `/register`, `/login` with one-click demo accounts. JWT in an httpOnly cookie (Bearer also accepted), bcrypt hashing, friendly validation, duplicate-email and wrong-password handling. Login and logout update the page without a reload |
| U2 | Profile with hometown details (city/village, district, state, current city, bio, photo) | P0 | ✅ | `/profile/edit` (all fields, avatar and cover upload, live preview). `/u/:id` shows village, city, district and state, current city and bio |
| U3 | Search, browse, join, or request to create a city/village community | P0 | ✅ | `/explore` (search by name, place, state, tags; category and state filters; sort; pagination). Join public communities instantly, or request to join approval-required ones. Four-step "Request a community" wizard at `/communities/new` |
| U4 | Community feed of posts and updates | P0 | ✅ | `/c/:slug` feed: pinned announcements first, then newest, with infinite scroll. Personal home feed at `/home` |
| U5 | Create posts: text, images, announcements | P0 | ✅ | Composer on the community page plus the "Post" quick-post button from anywhere. Up to 4 photos (checked by file signature), tags, categories. Announcements for moderators notify every member |
| U6 | Like, comment and share posts | P0 | ✅ | Optimistic like toggle with counts, threaded comment list with add and delete, Share copies a link to the post and counts shares |
| U7 | Create and join (RSVP) community events | P0 | ✅ | In-person or online events with capacity. RSVP and cancel (a full event cannot be joined, even under concurrency). Google Calendar and .ics download |
| U8 | In-app notifications for community activity | P1 | ✅ | Bell with unread badge plus `/notifications` (filters, mark read, mark all read). Triggers: like, comment, join request, approval or rejection, role change, removal, new, updated or cancelled event, announcement, community approved or rejected, report outcome |
| U9 | Report a post, comment or user | P1 | ✅ | Report dialog for posts, comments, users and communities. "Already reported" is shown up front. The reporter is told the outcome |

## 2. Community admin and moderator features (brief section 5.2)

| # | Requirement | Priority | Status | Where / how |
|---|---|---|---|---|
| M1 | Approve or reject member join requests | P0 | ✅ | `/c/:slug/manage` → Join requests: one by one, or "Approve all" / "Decline all" covering every pending request |
| M2 | Write and manage community rules and guidelines | P0 | ✅ | Manage → Rules and details: rules, description, tags, category, privacy, cover. Unsaved changes are protected. Rules are shown on the community page |
| M3 | Moderate posts and comments (hide/delete) | P0 | ✅ | Post and comment option menus for moderators (hide, unhide, delete). Hidden content is invisible to members, and counters stay accurate |
| M4 | Pin important announcements | P0 | ✅ | Pin or unpin from the post menu; pinned posts sit on top of the feed |
| M5 | Manage events and discussions | P1 | ✅ | Edit or cancel events (creator or moderator). Attendees are notified of cancellations and changes |
| M6 | Promote members to moderator | P1 | ✅ | Manage → Members: promote to moderator or admin, demote, remove, ban, unban. The founding admin is protected |

## 3. Platform admin features (brief section 5.3)

| # | Requirement | Priority | Status | Where / how |
|---|---|---|---|---|
| A1 | Approve community creation requests | P0 | ✅ | `/admin/communities` and the dashboard queue: approve, or reject with a reason. The requester becomes community admin and is notified |
| A2 | Manage users and moderators (suspend, change role) | P0 | ✅ | `/admin/users`: search, filters, suspend or reactivate, change role. Suspended users are signed out and told why |
| A3 | Monitor platform activity (dashboard with KPIs) | P0 | ✅ | `/admin`: 8 KPI cards, a 30-day growth chart, a category donut, top communities and the pending queue (see section 8) |
| A4 | Handle abuse reports and disputes | P1 | ✅ | `/admin/reports` and Manage → Reports: dismiss, hide or delete content, suspend the user. Related reports are closed together and every reporter is notified |
| A5 | Manage content categories and tags | P1 | ✅ | `/admin/categories`: create, edit, deactivate, delete. Communities can only use active categories |

## 4. Non-functional requirements (brief section 6)

| Area | Requirement | Status | How it is met |
|---|---|---|---|
| Performance | Page load under 3 s; concurrent users | ✅ | Measured LCP: about 0.6 s on desktop, and 2.2 s for the landing page on a throttled phone (1.6 Mbps, 4x CPU slowdown). Code-split routes, paginated feeds, indexed queries, gzip, lazy images. Concurrency was tested: likes and RSVPs fired simultaneously never double count or overbook |
| Security | Secure auth and data privacy | ✅ | bcrypt, httpOnly JWT cookie, token versioning (a password change revokes sessions), role middleware, Zod validation on every input, rate limits, helmet with CSP, CORS whitelist, NoSQL-injection sanitising, upload signature checks, no file paths or stack traces leaked |
| Usability | Simple, intuitive, mobile first; 3 taps or fewer to post | ✅ | Mobile bottom navigation, the quick-post button (2 to 3 taps), 40 px touch targets on phones, clear empty, loading and error states, keyboard-accessible menus, light and dark themes |
| Scalability | Many cities and villages | ✅ | Every post and event belongs to a community, the API is stateless, MongoDB Atlas, Cloudinary for images, Docker image |

## 5. Data model (brief section 10)

| Model | Status | Notes |
|---|---|---|
| User | ✅ | All brief fields plus `coverUrl`, `onboarded`, `lastActiveAt` (for DAU) and `tokenVersion`. Email unique; the password hash is never returned |
| Community | ✅ | All brief fields plus `postCount`, `lastActivityAt`, `rejectionReason`. Slug unique |
| Membership | ✅ | Roles member, moderator, admin; statuses pending, approved, rejected, banned. Unique index on {user, community} |
| Post | ✅ | All brief fields. Index {community, isPinned, createdAt} |
| Comment | ✅ | All brief fields plus `community` |
| Event | ✅ | All brief fields plus `attendeeCount`. Ended events become `completed` |
| Notification | ✅ | All brief types plus join_rejected, role_changed, membership_removed, event_updated, event_cancelled, community_rejected, report_resolved |
| Report, Category | ✅ | As in the brief, plus `resolution` and `resolvedAt` on reports |

## 6. REST API (brief section 11)

All endpoints in the brief exist under `/api/v1` with the stated permissions; full shapes are in [API_CONTRACT.md](API_CONTRACT.md) and the [Postman collection](Hometown_Hub.postman_collection.json) (69 requests).

| Group | Status | Notes |
|---|---|---|
| Auth (register, login, me, logout) | ☑️ | `POST /auth/logout` is deliberately open, so an expired or suspended session can always clear its cookie. Extras: `GET /auth/session`, `PUT /auth/password` |
| Users (view, update, my communities) | ✅ | Extras: my community requests, posts by user |
| Communities (browse/search, request, details, edit, join, leave, members, member actions) | ✅ | Extras: suggested, filters, bulk approve or decline |
| Posts and comments (feed, create, edit/delete, like, share, pin, hide, comments) | ☑️ | Posts of public communities can be read through the API without login; the web app still asks guests to log in. Private communities stay members-only |
| Events (list, create, view/edit/cancel, RSVP) | ✅ | `?upcoming=true/false`, `when` and `going=true` filters |
| Notifications (list, mark one, mark all) | ✅ | Extras: unread count, delete |
| Reports (create) | ✅ | Extras: `GET /reports/mine`, moderator resolution |
| Platform admin (stats, communities, users, reports, categories) | ✅ | All present |

## 7. Frontend pages (brief section 12)

| Page | Route | Status |
|---|---|---|
| Landing | `/` | ✅ |
| Register / Login | `/register`, `/login` | ✅ |
| Onboarding (pick hometown → suggested communities) | `/onboarding` | ✅ |
| Explore communities | `/explore` | ✅ |
| Request a community | `/communities/new` | ✅ |
| Community home (feed, pinned, about, rules) | `/c/:slug` (+ `/about`, `/members`) | ✅ |
| Community events | `/c/:slug/events` | ✅ |
| Event detail | `/events/:id` | ✅ |
| Post detail | `/posts/:id` | ✅ |
| Community settings (members, requests, rules, moderation) | `/c/:slug/manage` | ✅ |
| Profile | `/u/:id`, `/profile/edit` | ✅ |
| Notifications | `/notifications` | ✅ |
| Platform admin dashboard | `/admin`, `/admin/communities`, `/admin/users`, `/admin/reports`, `/admin/categories` | ✅ |
| Extras | `/home`, `/events`, `/settings`, 404 page | ✅ |

## 8. Key user flows (brief section 13)

| Flow | Status | Notes |
|---|---|---|
| Member flow: visit → register → select hometown → join or create community → feed → post/share → events → notifications | ✅ | Tested end to end in the browser without page reloads |
| Community onboarding: request form → pending → admin approves or rejects → requester becomes community_admin and is notified → appears in Explore | ✅ | The "onboarding module" deliverable |
| Join request: Join → pending → moderators notified → approve or reject → user notified | ✅ | Both paths tested |

## 9. KPIs on the admin dashboard (brief section 16)

| KPI | Status | Computation |
|---|---|---|
| Registered users | ✅ | `User.countDocuments()` (matched against the database) |
| Active communities | ✅ | Approved communities with a visible post in the last 30 days |
| Daily active users | ✅ | `lastActiveAt` today, in `APP_TIMEZONE` (default Asia/Kolkata); weekly also shown |
| Post and engagement rate | ✅ | (likes + comments + shares) ÷ posts, last 30 days |
| Event participation rate | ✅ | Average RSVPs per non-cancelled event |
| Community growth rate | ✅ | Joins this week vs last week (%); shows "New" when last week had none |
| Charts | ✅ | 30-day line chart (new users, posts, memberships), communities by category, top communities |

## 10. Sample data (brief section 17)

| Requirement | Status | Notes |
|---|---|---|
| The five sample communities (Nunna, Guntur, Tenali, Vijayawada, Mangalagiri) | ☑️ | Seeded with the brief's names, places, descriptions and created dates. Member counts are real (computed from seeded memberships), so they are smaller than the brief's illustrative figures |
| 5-10 users, posts, 2-3 events | ✅ | About 45 users, about 45 posts with comments and likes, about 10 events, plus extra communities and pending requests for the admin demo |

## 11. Tech stack and structure (brief sections 8, 9, 14)

| Requirement | Status | Notes |
|---|---|---|
| React (Vite) + React Router + Tailwind | ✅ | React 19, Vite 8, React Router 7 (data router), Tailwind CSS 4 |
| Context API + Axios | ✅ | AuthContext plus TanStack Query for server data |
| Node.js + Express, MongoDB + Mongoose | ✅ | Express 5, Mongoose 9 |
| JWT + bcrypt, Cloudinary + Multer | ✅ | Local `/uploads` fallback when Cloudinary is not configured |
| DB-stored in-app notifications | ✅ | |
| Roles user, moderator, community_admin, platform_admin | ✅ | Enforced on the API and reflected in the UI |
| Suggested folder structure | ✅ | `client/src/{api,components,context,hooks,layouts,pages,routes,lib}`, `server/src/{config,controllers,middleware,models,routes,services,validators,seed}` |

## 12. Deliverables and submission checklist (brief section 18)

| Deliverable | Status | Where |
|---|---|---|
| Functional web application, all P0 features | ✅ | Sections 1-3 above |
| Live URL works | ⏳ | Deploy with the steps in [TECHNICAL.md section 11](TECHNICAL.md#11-deployment), then add the link to the README |
| Admin dashboard (platform admin + community management screens) | ✅ | `/admin/*` and `/c/:slug/manage` |
| Onboarding module (community request/approval + new-user hometown onboarding) | ✅ | `/communities/new`, admin approval queue, `/onboarding` |
| PRD | ✅ | [PRD.md](PRD.md): problem, objectives, personas, scope, features, flows, KPIs, assumptions and constraints, future scope, brief clarifications, deliberate deviations |
| Technical documentation | ✅ | [TECHNICAL.md](TECHNICAL.md): architecture diagram, stack, data model, API reference, security, setup, env variables, deployment |
| Deployment-ready build | ✅ | `.env.example` files, root scripts (`install:all`, `dev`, `seed`, `test`, `build`, `start`), `render.yaml`, `client/vercel.json`, `Dockerfile`, `docker-compose.yml`, GitHub Actions CI |
| Postman collection | ✅ | [Hometown_Hub.postman_collection.json](Hometown_Hub.postman_collection.json), 69 requests, ids captured automatically |
| Demo credentials (user, community admin, platform admin) | ✅ | README and one-click buttons on the login page |
| Screenshots in README | ✅ | 21 screenshots, desktop, dark and mobile |
| Demo video | Optional | Not included; record one after deploying if you want it |
| Brief clarifications ("Pandit", "bookings", "service requests") | ✅ | Interpreted in PRD section 11 |
| Out-of-scope items not built (native apps, ads, AI moderation, government alerts) | ✅ | Listed as future scope in the PRD |
