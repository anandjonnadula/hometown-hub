# Hometown Hub - API Contract (source of truth)

Base URL: `/api/v1`. Both the server and the client MUST follow this document exactly.

Legend: 🔓 optional auth · 🔒 logged in (active account) · 👁 can view community · 👤 approved member · 🛡️ moderator/admin of that community (or platform admin) · 👑 community admin (or platform admin) · ⭐ platform admin

## Conventions

- Success: `{ "success": true, "data": <payload>, "meta"?: {...} }`
- Error: `{ "success": false, "message": "Human readable", "errors"?: [{ "field": "email", "message": "..." }] }`
- Paginated lists: `data` is an array; `meta = { page, limit, total, totalPages, hasMore }`. Query `?page=1&limit=10` (default limit 10, max 50 unless stated).
- Auth: JWT in httpOnly cookie `hh_token` (set on login/register). `Authorization: Bearer <token>` also accepted. Client uses `withCredentials: true`.
- IDs are Mongo ObjectId strings in `_id`. Dates are ISO strings.
- `:id` for communities accepts an ObjectId; `GET /communities/:slug` accepts slug or id.
- Status codes: 400 validation, 401 not logged in, 403 forbidden/suspended, 404 missing, 409 conflict, 429 rate limited.
- A suspended account gets 403 with `code: "ACCOUNT_SUSPENDED"` in the error body (authenticated routes and login); the client signs out and shows an explanation on `/login?reason=suspended`.
- Validation messages are friendly, e.g. "Page must be 1 or more", "Limit must be 50 or less", "City must be at most 80 characters". Boolean fields accept only true/false/1/0/yes/no/on/off. Malformed multipart bodies return 400 "Invalid upload. Please try again."; a missing `/uploads/...` file returns 404 "File not found".
- Multipart endpoints accept the same fields as JSON; arrays (`tags`, `rules`) may be JSON strings or comma-separated; `location`/`hometown` may be a JSON string; booleans may be "true"/"false".
- Images: JPG/PNG/WEBP/GIF, max 5 MB each, max 4 per request, checked by file signature (magic bytes), not just the declared type. Image URLs may be absolute (`https://...`) or relative (`/uploads/...`).

## Embedded shapes

- **UserSummary**: `{ _id, name, avatarUrl, hometown: {village, city, district, state, country}, currentCity, role }`
- **CommunitySummary**: `{ _id, name, slug, coverImageUrl, location, category, privacy }`
- **User (full, self/admin)**: `{ _id, name, email, avatarUrl, coverUrl, bio, hometown, currentCity, role: 'user'|'platform_admin', status: 'active'|'suspended', onboarded, lastActiveAt, createdAt, updatedAt }` (never `passwordHash`)
- **Community**: `{ _id, name, slug, description, coverImageUrl, location, category, tags[], rules[], privacy: 'public'|'approval_required', status: 'pending'|'approved'|'rejected', rejectionReason, createdBy (founding admin id; populated UserSummary on detail), memberCount, postCount, lastActivityAt, createdAt, updatedAt }`
- **MyMembership**: `{ role: 'member'|'moderator'|'admin', status: 'pending'|'approved'|'rejected'|'banned' } | null`
- **Post**: `{ _id, community: CommunitySummary, author: UserSummary, type: 'post'|'announcement', content, images[], tags[], category, likeCount, commentCount, shareCount, isPinned, isHidden, editedAt, createdAt, updatedAt, likedByMe }`
- **Comment**: `{ _id, post, community, author: UserSummary, content, isHidden, createdAt, updatedAt }`
- **Event**: `{ _id, community: CommunitySummary, createdBy: UserSummary, title, description, coverImageUrl, venue, isOnline, meetingLink, startDateTime, endDateTime, capacity (0 = unlimited), attendeeCount, status: 'upcoming'|'cancelled'|'completed' (ended events report 'completed'), isAttending, isFull, isPast, hasMeetingLink, createdAt, updatedAt }` (+ `attendeesPreview: UserSummary[]` and `permissions: { canEdit }` on detail). `meetingLink` is an empty string unless the viewer is attending, created the event, or (on detail) can edit it.
- **Notification**: `{ _id, type, message, link, isRead, refModel, refId, actor: UserSummary|null, createdAt }`
- **Member**: `{ _id (membership id), user: UserSummary, role, status, joinedAt, requestedAt }`
- **Report**: `{ _id, reporter: UserSummary, targetType: 'post'|'comment'|'user'|'community', targetId, target: <preview|null>, community: CommunitySummary|null, reason, details, status: 'open'|'resolved'|'dismissed', resolution, resolvedBy: UserSummary|null, resolvedAt, createdAt }`
  - target preview: post `{ _id, content, images, author: UserSummary, isHidden }` · comment `{ _id, content, post, author: UserSummary, isHidden }` · user `UserSummary + status` · community `CommunitySummary`
- **Category**: `{ _id, name, slug, type: 'community'|'post', description, icon, isActive }`

Server helpers to use: `toPostDTO`, `toEventDTO`, `withMyMembership`, `POST_POPULATE`, `EVENT_POPULATE` (src/services/serializers.js), `USER_PUBLIC_FIELDS`, `COMMUNITY_SUMMARY_FIELDS` (src/utils/fields.js), access helpers (src/services/access.js), `notify` (src/services/notificationService.js), `saveImage/saveImages` (src/services/uploadService.js).

Community visibility (`canView`): approved+public → any logged-in user; approval_required → approved members; pending/rejected → creator and platform admin only; banned users never. Moderators/admins and platform admins always.

---

## Auth (`auth.routes.js`)

| Method | Path | Auth | Body | Response `data` |
|---|---|---|---|---|
| POST | `/auth/register` | - (authLimiter) | `{ name (2-60), email, password (8-72, at least one letter and one number), hometown?, currentCity? }` | 201 `{ user: User, token }` + cookie. `onboarded=false`. 409 if email taken |
| POST | `/auth/login` | - (authLimiter) | `{ email, password }` | `{ user, token }` + cookie. 401 "Invalid email or password". 403 `ACCOUNT_SUSPENDED` if suspended. Passwords use bcrypt cost 10; older hashes are upgraded on login |
| GET | `/auth/me` | 🔒 | - | `User` |
| GET | `/auth/session` | 🔓 | - | `User`, or `null` for guests/suspended accounts (always 200; used by the SPA on load) |
| POST | `/auth/logout` | - | - | `null`, clears cookie. Deliberately open (the brief marks it 🔒) so an expired or suspended session can always clear its cookie. JWTs are stateless: a token stays valid until it expires, while a password change revokes every session |
| PUT | `/auth/password` | 🔒 | `{ currentPassword, newPassword }` | `null`. 400 if current wrong |

## Users (`user.routes.js`)

| Method | Path | Auth | Notes / Response `data` |
|---|---|---|---|
| GET | `/users/me/communities` | 🔒 | `?status=approved|pending` (default approved). Array of `Community + { myMembership }` for my memberships (approved communities only). No pagination |
| GET | `/users/me/community-requests` | 🔒 | Array of `Community` I created (any status), newest first |
| PUT | `/users/me` | 🔒 | JSON or multipart (`avatar`, `cover` files). Fields: `name, bio (≤300), currentCity, hometown, onboarded, removeAvatar, removeCover`. Returns `User` |
| GET | `/users/:id` | 🔒 | `{ user: UserSummary + { bio, coverUrl, createdAt, status, email (only self/platform admin) }, stats: { communities, posts, eventsAttending }, communities: (CommunitySummary + memberCount + myRole)[] (approved memberships, approved communities, max 12) }`. 404 if missing |
| GET | `/users/:id/posts` | 🔒 | Paginated `Post[]` by the user, only in communities the viewer can view, hidden excluded (unless platform admin) |

## Communities & membership (`community.routes.js`)

| Method | Path | Auth | Notes / Response `data` |
|---|---|---|---|
| GET | `/communities` | 🔓 | Approved only. `?search&state&city&category&sort=popular|newest|active&page&limit` (default limit 12). Search is case-insensitive over name, city, village, district, state, tags. Paginated `(Community + myMembership)[]` |
| GET | `/communities/suggested` | 🔒 | Up to 8 approved communities matching my hometown (village/city/district/state, best match first), excluding ones I'm already approved/pending in; filled with popular ones. `(Community + myMembership + matchReason?)[]` |
| GET | `/communities/filters` | 🔓 | `{ states: string[], categories: string[] }` derived from approved communities |
| POST | `/communities` | 🔒 (writeLimiter) | Multipart (`cover` file) or JSON: `{ name (3-80), description (10-1000), location {village?, city (req), district?, state (req), country?}, category, tags[], rules[], privacy }`. `category` must be an active community Category (name or slug, case-insensitive; stored as its name), else 400. 409 "You already have a pending request with this name". Creates `status: pending` (platform admin → approved immediately + admin membership). 201 `Community` |
| GET | `/communities/:slug` | 🔓 | `{ community: Community (createdBy: UserSummary), membership: MyMembership, permissions: { canView, canPost, canModerate, isAdmin }, stats: { upcomingEvents, posts, members }, team: Member[] (approved admins+moderators) }`. Pending/rejected → 404 except creator/platform admin |
| PUT | `/communities/:id` | 🛡️ | Multipart (`cover`) or JSON: any of `name, description, location, category, tags, rules, privacy, removeCover`. Same category rule (the current category may be resent unchanged even if it was deactivated). Switching privacy from approval_required to public approves all pending requests (memberCount updated, `join_approved` sent). Returns `Community` |
| POST | `/communities/:id/join` | 🔒 | Public → approved, memberCount++; approval_required → pending + notify managers (`join_request`, link `/c/:slug/manage`). 409 if already approved/pending; 403 if banned; rejected may re-request. 400 if community not approved. Returns `{ membership: MyMembership, memberCount }` |
| DELETE | `/communities/:id/leave` | 🔒 | Removes my membership (cancels pending). 400 if I'm the only admin. Returns `{ memberCount }` |
| GET | `/communities/:id/members` | 👁 (status≠approved: 🛡️) | `?status=approved|pending|banned&role&search&page&limit` (default limit 20). Paginated `Member[]`, admins first then moderators then by joinedAt |
| PATCH | `/communities/:id/members/:userId` | 🛡️ | `{ action: 'approve'|'reject'|'ban'|'unban'|'remove'|'set_role', role?: 'member'|'moderator'|'admin' }`. Moderators may only act on plain members and cannot set_role; only 👑 may set_role. Cannot act on yourself. Cannot remove/demote/ban the last admin. Keeps memberCount accurate. Notifies (`join_approved`, `join_rejected`, `role_changed`, `membership_removed` on remove/ban). The founding admin (`community.createdBy`) cannot be demoted, removed or banned except by a platform admin (403). Returns `Member` (or `null` after remove) |
| POST | `/communities/:id/members/bulk` | 🛡️ | `{ action: 'approve'|'reject' }`. Acts on every pending request (not just one page), keeps memberCount accurate, notifies each person. `{ action, updated }` |

## Posts & comments (`post.routes.js`)

| Method | Path | Auth | Notes / Response `data` |
|---|---|---|---|
| GET | `/feed` | 🔒 | Paginated `Post[]` from all communities where I'm an approved member, newest first, hidden excluded |
| GET | `/communities/:id/posts` | 👁 (guests may read public communities; the web app still asks guests to log in) | `?type=post|announcement&page&limit`. Pinned first, then newest. Hidden excluded unless 🛡️ |
| POST | `/communities/:id/posts` | 👤 (writeLimiter) | Multipart `images` (≤4) or JSON: `{ content (≤5000), type?, tags?, category? }`. Needs content or at least one image. Membership is checked before uploaded files are read. `type: 'announcement'` requires 🛡️. Announcement → notify all members (`announcement`). Updates community postCount/lastActivityAt. 201 `Post` |
| GET | `/posts/:id` | 👁 | `Post`. Hidden → 404 unless author or 🛡️ |
| PUT | `/posts/:id` | author | `{ content?, tags?, category? }` sets editedAt. Returns `Post` |
| DELETE | `/posts/:id` | author or 🛡️ | Deletes post and its comments, postCount--, and removes its uploaded images (best effort). `null` |
| POST | `/posts/:id/like` | 👤 | Atomic toggle. Notify author on like (`like`, link `/posts/:id`). `{ liked, likeCount }` |
| POST | `/posts/:id/share` | 🔒 + 👁 | shareCount++. `{ shareCount, url }` (url = first CLIENT_URL + `/posts/:id`; the web app copies a link built from its own origin) |
| PATCH | `/posts/:id/pin` | 🛡️ | `{ isPinned? }` (toggle if omitted). Returns `Post` |
| PATCH | `/posts/:id/hide` | 🛡️ | `{ isHidden? }` (toggle if omitted). Returns `Post` |
| GET | `/posts/:id/comments` | 👁 | `?page&limit` (default 20), oldest first. Hidden excluded unless 🛡️. Paginated `Comment[]` |
| POST | `/posts/:id/comments` | 👤 (writeLimiter) | `{ content (1-2000) }`. commentCount++. Notify post author (`comment`). 201 `Comment` |
| DELETE | `/comments/:id` | author or 🛡️ | commentCount--. `null` |
| PATCH | `/comments/:id/hide` | 🛡️ | `{ isHidden? }` toggle. Returns `Comment` |

## Events (`event.routes.js`)

| Method | Path | Auth | Notes / Response `data` |
|---|---|---|---|
| GET | `/events` | 🔒 | `?when=upcoming|past&upcoming=true|false&going=true&page&limit`. Events from my approved communities (`going=true`: only ones I RSVPed to). Paginated `Event[]` |
| GET | `/communities/:id/events` | 👁 | `?when=upcoming|past|all&upcoming=true|false&going=true&page&limit` (default upcoming; `when` wins over `upcoming`). Upcoming = status upcoming and not ended (cancelled and completed excluded), sorted start asc; past = ended, cancelled or completed, sorted start desc. `meta.total` and community `stats.upcomingEvents` use the same definition. Paginated `Event[]` |
| POST | `/communities/:id/events` | 👤 (writeLimiter) | Multipart (`cover`) or JSON: `{ title (3-120), description?, venue?, isOnline?, meetingLink?, startDateTime, endDateTime?, capacity? }`. start must be in the future and within 5 years; end after start; venue required unless online; meetingLink (http/https) required when online. Creator auto-attends. Notify members (`new_event`, link `/events/:id`). 201 `Event` |
| GET | `/events/:id` | 👁 | `Event` with `attendeesPreview` and `permissions: { canEdit }` |
| PUT | `/events/:id` | creator or 🛡️ | Multipart or JSON, same fields + `status: 'upcoming'|'cancelled'`. Cancelling notifies attendees (`event_cancelled`); reinstating, or changing time, venue, online switch or meeting link notifies them (`event_updated`). Returns `Event` |
| DELETE | `/events/:id` | creator or 🛡️ | Sets status `cancelled`, notifies attendees (`event_cancelled`). Returns `Event` |
| POST | `/events/:id/rsvp` | 👤 | Atomic toggle. 409 "This event is full"; 400 when joining a cancelled or past event (leaving a cancelled event is allowed). `{ attending, attendeeCount }` |
| GET | `/events/:id/attendees` | 👁 | Paginated `UserSummary[]` (default limit 30) |

## Notifications (`notification.routes.js`)

| Method | Path | Auth | Notes / Response `data` |
|---|---|---|---|
| GET | `/notifications` | 🔒 | `?unread=true&page&limit` (default 20). Paginated `Notification[]` newest first; `meta.unreadCount` |
| GET | `/notifications/unread-count` | 🔒 | `{ count }` |
| PATCH | `/notifications/read-all` | 🔒 | `{ updated }` |
| PATCH | `/notifications/:id/read` | 🔒 (own) | `Notification` |
| DELETE | `/notifications/:id` | 🔒 (own) | `null` |

## Reports (`report.routes.js`)

| Method | Path | Auth | Notes / Response `data` |
|---|---|---|---|
| POST | `/reports` | 🔒 (writeLimiter) | `{ targetType, targetId, reason: 'spam'|'harassment'|'hate_speech'|'misinformation'|'inappropriate'|'impersonation'|'other', details? (≤1000) }`. 404 if target missing; 400 reporting yourself/own content; 409 if I already have an open report on it. 201 `Report` |
| GET | `/reports/mine` | 🔒 | `?targetType&targetId`. `{ reported }`: whether I already have an open report on that target (lets the client show "Already reported" before submitting) |
| GET | `/communities/:id/reports` | 🛡️ | `?status=open|resolved|dismissed&page`. Reports whose `community` is this community. Paginated `Report[]` |
| GET | `/admin/reports` | ⭐ | `?status&targetType&page`. Paginated `Report[]` |
| PATCH | `/reports/:id` | 🛡️ of report.community, or ⭐ | `{ status: 'resolved'|'dismissed', resolution?, action?: 'none'|'hide_content'|'delete_content'|'suspend_user' }`. `suspend_user` ⭐ only (suspends target user or content author). Taking action also resolves every other open report on the same target. Notifies each reporter (`report_resolved`) with what happened, linking to the post or community while it is still viewable. Returns `Report` |
| PATCH | `/admin/reports/:id` | ⭐ | Same as above |

## Platform admin (`admin.routes.js`) - all ⭐

| Method | Path | Notes / Response `data` |
|---|---|---|
| GET | `/admin/stats` | `{ totals: { users, communities, pendingCommunities, posts, events, openReports, memberships }, kpis: { dau, wau, activeCommunities, engagementRate, eventParticipationRate, participationEvents, communityGrowthRate (null when last week had 0 joins and this week has some), joinsThisWeek, joinsLastWeek, newUsersThisWeek }, charts: { daily: [{ date: 'YYYY-MM-DD', users, posts, memberships, activeCommunities }] (last 30 days, zero-filled), communitiesByCategory: [{ name, value }], topCommunities: [{ _id, name, slug, memberCount, postCount }] (top 5) }, recent: { communities: Community[] (5 newest pending), reports: number } }`. Hidden posts are excluded from post totals, active communities and engagement. Days and DAU use `APP_TIMEZONE` (default Asia/Kolkata) |
| GET | `/admin/communities` | `?status=pending|approved|rejected|all&search&page&limit`. Paginated `Community[]` with `createdBy: UserSummary + email` |
| PATCH | `/admin/communities/:id` | `{ status: 'approved'|'rejected', rejectionReason? }`. Approve → creator becomes approved `admin` member (upsert), memberCount recalculated, notify `community_approved` (link `/c/:slug`). Reject → notify `community_rejected`; only pending requests can be rejected (400 otherwise). Returns `Community` |
| DELETE | `/admin/communities/:id` | Deletes community and its memberships, posts, comments, events, reports, notifications and uploaded images. `null` |
| GET | `/admin/users` | `?search&role&status&page&limit`. Paginated `(User + { communityCount, postCount })[]` |
| PATCH | `/admin/users/:id` | `{ status?, role? }`. 400 on self. Returns `User` |
| GET | `/admin/categories` | `?type`. Array `Category[]` (all, incl. inactive) |
| POST | `/admin/categories` | `{ name, type, description?, icon?, isActive? }` → 201 `Category`. 409 duplicate |
| PUT | `/admin/categories/:id` | same fields → `Category` |
| DELETE | `/admin/categories/:id` | `null` |

## Public (`public.routes.js`)

| Method | Path | Notes / Response `data` |
|---|---|---|
| GET | `/categories` | `?type=community|post`. Active `Category[]` sorted by name |
| GET | `/stats/public` | `{ users, communities, posts, events, cities }` for the landing page |

## Notification types

`like, comment, join_request, join_approved, join_rejected, role_changed, membership_removed, new_event, event_updated, event_cancelled, announcement, community_approved, community_rejected, report_resolved`. `link` is a client route (`/posts/:id`, `/events/:id`, `/c/:slug`, `/c/:slug/manage`, `/notifications`).

## Client routes

`/`, `/login`, `/register`, `/onboarding`, `/home` (my feed), `/explore`, `/communities/new`, `/c/:slug`, `/c/:slug/events` (`?when=past`), `/c/:slug/members`, `/c/:slug/manage`, `/events` (my events; `?tab=going|past`), `/events/:id`, `/events/:id/edit`, `/c/:slug/events/new` (create), `/posts/:id`, `/u/:id`, `/profile/edit`, `/notifications`, `/settings`, `/admin`, `/admin/communities`, `/admin/users`, `/admin/reports`, `/admin/categories`, `*` (404).
