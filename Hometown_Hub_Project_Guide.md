# Hometown Hub – Digital Community Platform
### Project Guide & Execution Plan (Unified Mentor)

> Source: Unified Mentor Project Allotment Portal — Project ID 29756
> Purpose of this file: one place with the full brief, how to read it, and a build plan you can follow.

---

## 1. Project at a Glance

| Item | Details |
|---|---|
| **Project** | Hometown Hub – a web platform where people from the same city, town or village connect, share updates and run events |
| **Inspiration** | Nextdoor (hyperlocal social network) |
| **Type** | Full-stack, responsive web application |
| **Users** | Members, Community Admins/Moderators, Platform Admin |
| **Suggested stack** | React/Next.js + Tailwind/Bootstrap · Node.js + Express · MongoDB/PostgreSQL · REST APIs · AWS/Vercel/Netlify |
| **Final deliverables** | Working web app, admin dashboard, onboarding module, PRD + technical docs, deployment-ready build |

---

## 2. Problem & Context

People who move away for work or study lose touch with their hometown. General social media is too broad for local news and planning, and today community talk is spread across WhatsApp groups. The current gaps:

- No dedicated platform for hometown or local communities
- Community talk is split across WhatsApp groups
- No structured way to post local announcements or events
- Local issues, news and initiatives get little visibility
- It is hard to find and reconnect with people from the same hometown

---

## 3. Objectives

**Primary**
- Let people from the same city or village connect online
- Give communities one central place for updates and discussions
- Support local event organization and announcements
- Strengthen community bonding and participation

**Secondary**
- Preserve local culture and traditions
- Enable community-led initiatives and support groups
- Provide local news and alerts
- Encourage collaboration within communities

---

## 4. Scope

| ✅ In scope | ❌ Out of scope |
|---|---|
| Responsive web platform | Native mobile apps |
| Community creation & membership | Paid advertisements |
| Posts, announcements, discussions | Advanced AI-based moderation |
| Event creation & management | Government / emergency alert integration |

---

## 5. Functional Requirements (with priority)

Priority key: **P0** = must have for submission · **P1** = should have · **P2** = nice to have

### 5.1 Member (User) Features
| # | Feature | Priority |
|---|---|---|
| U1 | Register & log in (email + password, JWT) | P0 |
| U2 | Profile with hometown details (city/village, district, state, current city, bio, photo) | P0 |
| U3 | Search, browse, join or request to create a city/village community | P0 |
| U4 | Community feed of posts and updates | P0 |
| U5 | Create posts: text, images, announcements | P0 |
| U6 | Like, comment and share posts | P0 |
| U7 | Create and join (RSVP) community events | P0 |
| U8 | Notifications for community activity (in-app) | P1 |
| U9 | Report a post, comment or user | P1 |

### 5.2 Community Admin / Moderator Features
| # | Feature | Priority |
|---|---|---|
| M1 | Approve or reject member join requests | P0 |
| M2 | Write and manage community rules/guidelines | P0 |
| M3 | Moderate posts and comments (hide/delete) | P0 |
| M4 | Pin important announcements | P0 |
| M5 | Manage events and discussions | P1 |
| M6 | Promote members to moderator | P1 |

### 5.3 Platform Admin Features
| # | Feature | Priority |
|---|---|---|
| A1 | Approve community creation requests | P0 |
| A2 | Manage users and moderators (suspend, change role) | P0 |
| A3 | Monitor platform activity (dashboard with KPIs) | P0 |
| A4 | Handle abuse reports and disputes | P1 |
| A5 | Manage content categories and tags | P1 |

---

## 6. Non-Functional Requirements

| Area | Requirement | How to meet it |
|---|---|---|
| Performance | Page load < 3 s; handle concurrent users | Paginate feeds, index DB fields, compress images (Cloudinary), lazy-load images |
| Security | Secure auth & data privacy | bcrypt password hashing, JWT (httpOnly cookie or short-lived token), role-based middleware, input validation, rate limiting, helmet, CORS whitelist |
| Usability | Simple, intuitive, mobile-first | Design for mobile width first with Tailwind, clear empty states, ≤3 taps to post |
| Scalability | Many cities and villages | Every post/event is tied to a `communityId`; stateless API; cloud DB |

---

## 7. ⚠️ Points to Clarify in the Brief

The brief seems to reuse text from another project template. Read these lines as follows, and **confirm with your mentor** if you can:

| Text in brief | Likely meaning for this project |
|---|---|
| "Sample **Pandit** Data" | Sample **Community** data (the fields listed — Community Name, City/Village, Description, Member Count, Created Date — are community fields) |
| "**Pandit onboarding** module" (deliverable) | **Community onboarding** module: the flow where a user requests a new community and a platform admin approves it, plus new-member onboarding (pick hometown → join community) |
| "supports concurrent **bookings**" | Supports concurrent **users** / requests |
| "REST APIs for **service requests**, status updates, and notifications" | REST APIs for posts, community requests, membership status and notifications |

Also note a few typos in the brief ("communitie", "Moanitor"). Fix them in your PRD.

---

## 8. Recommended Tech Stack

Stays within the suggested stack:

| Layer | Choice | Why |
|---|---|---|
| Frontend | **React (Vite)** + React Router + **Tailwind CSS** | Fast setup, mobile-first styling |
| State / data | Context API or Redux Toolkit; Axios | Simple global auth state |
| Backend | **Node.js + Express.js** | Suggested in the brief |
| Database | **MongoDB Atlas** + Mongoose | Free tier, flexible schema for posts/feeds |
| Auth | JWT + bcrypt | Standard, role-based |
| Images | Cloudinary (or AWS S3) + Multer | Free tier, auto image optimization |
| Notifications | DB-stored in-app notifications (optional: Socket.io for real time) | Meets the requirement without extra services |
| Deployment | Frontend → **Vercel**; Backend → AWS (EC2/Elastic Beanstalk) or Render; DB → MongoDB Atlas | Matches the AWS/Vercel option |
| Docs | README, Postman collection, PRD (Markdown/PDF) | Required deliverables |

> Alternative: **Next.js + PostgreSQL (Prisma)** deployed fully on Vercel. Pick one and stick to it.

---

## 9. System Architecture

```
[ React (Vercel) ]  --HTTPS/REST-->  [ Express API (AWS/Render) ]  -->  [ MongoDB Atlas ]
        |                                   |
        |                                   +--> [ Cloudinary (images) ]
        +-- JWT in header / cookie          +--> [ Notifications collection ]
```

Roles: `user` · `moderator` (per community) · `community_admin` (per community) · `platform_admin` (global)

---

## 10. Data Model (MongoDB / Mongoose)

### User
```js
{
  name, email (unique), passwordHash, avatarUrl, bio,
  hometown: { village, city, district, state, country },
  currentCity,
  role: 'user' | 'platform_admin',
  status: 'active' | 'suspended',
  createdAt, updatedAt
}
```

### Community
```js
{
  name, slug (unique), description, coverImageUrl,
  location: { village, city, district, state, country },
  category,                    // e.g. Village, Town, City, Alumni
  tags: [String],
  rules: [String],
  privacy: 'public' | 'approval_required',
  status: 'pending' | 'approved' | 'rejected',   // platform admin approval
  createdBy: ObjectId<User>,
  memberCount: Number,
  createdAt
}
```

### Membership (join table — keeps per-community roles)
```js
{
  user: ObjectId<User>, community: ObjectId<Community>,
  role: 'member' | 'moderator' | 'admin',
  status: 'pending' | 'approved' | 'rejected' | 'banned',
  joinedAt
}
// unique index on { user, community }
```

### Post
```js
{
  community: ObjectId, author: ObjectId,
  type: 'post' | 'announcement',
  content, images: [String], tags: [String],
  likes: [ObjectId<User>], likeCount, commentCount, shareCount,
  isPinned: Boolean, isHidden: Boolean,
  createdAt
}
// index on { community, isPinned, createdAt }
```

### Comment
```js
{ post: ObjectId, author: ObjectId, content, isHidden, createdAt }
```

### Event
```js
{
  community: ObjectId, createdBy: ObjectId,
  title, description, coverImageUrl,
  venue, isOnline, meetingLink,
  startDateTime, endDateTime, capacity,
  attendees: [ObjectId<User>],
  status: 'upcoming' | 'cancelled' | 'completed',
  createdAt
}
```

### Notification
```js
{
  recipient: ObjectId, actor: ObjectId,
  type: 'like' | 'comment' | 'join_request' | 'join_approved' | 'new_event' | 'announcement' | 'community_approved',
  refModel, refId, message, isRead: Boolean, createdAt
}
```

### Report
```js
{
  reporter: ObjectId, targetType: 'post' | 'comment' | 'user' | 'community',
  targetId, reason, details,
  status: 'open' | 'resolved' | 'dismissed', resolvedBy, createdAt
}
```

### Category (admin-managed)
```js
{ name, slug, type: 'community' | 'post', isActive }
```

---

## 11. REST API Design

Base URL: `/api/v1` · 🔒 = logged in · 🛡️ = moderator/admin of that community · 👑 = platform admin

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register |
| POST | `/auth/login` | Log in, returns JWT |
| GET | `/auth/me` 🔒 | Current user |
| POST | `/auth/logout` 🔒 | Log out |

### Users
| Method | Endpoint | Description |
|---|---|---|
| GET | `/users/:id` 🔒 | View profile |
| PUT | `/users/me` 🔒 | Update profile & hometown |
| GET | `/users/me/communities` 🔒 | My communities |

### Communities
| Method | Endpoint | Description |
|---|---|---|
| GET | `/communities?search=&state=&city=&page=` | Browse/search approved communities |
| POST | `/communities` 🔒 | Request a new community (status = pending) |
| GET | `/communities/:slug` | Community details |
| PUT | `/communities/:id` 🛡️ | Edit details & rules |
| POST | `/communities/:id/join` 🔒 | Join or request to join |
| DELETE | `/communities/:id/leave` 🔒 | Leave |
| GET | `/communities/:id/members?status=pending` 🛡️ | List members / requests |
| PATCH | `/communities/:id/members/:userId` 🛡️ | Approve, reject, ban, change role |

### Posts & Comments
| Method | Endpoint | Description |
|---|---|---|
| GET | `/communities/:id/posts?page=` 🔒 | Feed (pinned first, then newest) |
| POST | `/communities/:id/posts` 🔒 | Create post/announcement (multipart for images) |
| PUT / DELETE | `/posts/:id` 🔒 | Author edit/delete |
| POST | `/posts/:id/like` 🔒 | Toggle like |
| POST | `/posts/:id/share` 🔒 | Increment share / copy link |
| PATCH | `/posts/:id/pin` 🛡️ | Pin / unpin |
| PATCH | `/posts/:id/hide` 🛡️ | Hide (moderation) |
| GET / POST | `/posts/:id/comments` 🔒 | List / add comments |
| DELETE | `/comments/:id` 🔒/🛡️ | Delete comment |

### Events
| Method | Endpoint | Description |
|---|---|---|
| GET | `/communities/:id/events?upcoming=true` 🔒 | List events |
| POST | `/communities/:id/events` 🔒 | Create event |
| GET / PUT / DELETE | `/events/:id` | View / edit / cancel |
| POST | `/events/:id/rsvp` 🔒 | Join / leave event |

### Notifications
| Method | Endpoint | Description |
|---|---|---|
| GET | `/notifications` 🔒 | My notifications |
| PATCH | `/notifications/:id/read` 🔒 | Mark one read |
| PATCH | `/notifications/read-all` 🔒 | Mark all read |

### Reports
| Method | Endpoint | Description |
|---|---|---|
| POST | `/reports` 🔒 | Report content |

### Platform Admin
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/stats` 👑 | KPI numbers for dashboard |
| GET | `/admin/communities?status=pending` 👑 | Community requests |
| PATCH | `/admin/communities/:id` 👑 | Approve / reject |
| GET | `/admin/users` 👑 | List users |
| PATCH | `/admin/users/:id` 👑 | Suspend / change role |
| GET / PATCH | `/admin/reports` 👑 | View / resolve reports |
| CRUD | `/admin/categories` 👑 | Manage categories & tags |

---

## 12. Frontend Pages

| Page | Route | Who |
|---|---|---|
| Landing | `/` | Everyone |
| Register / Login | `/register`, `/login` | Guests |
| Onboarding (pick hometown → suggested communities) | `/onboarding` | New users |
| Explore communities | `/explore` | Users |
| Request a community | `/communities/new` | Users |
| Community home (feed, pinned, about, rules) | `/c/:slug` | Members |
| Community events | `/c/:slug/events` | Members |
| Event detail | `/events/:id` | Members |
| Post detail | `/posts/:id` | Members |
| Community settings (members, requests, rules, moderation) | `/c/:slug/manage` | Mods/Admins |
| Profile | `/u/:id`, `/profile/edit` | Users |
| Notifications | `/notifications` | Users |
| Platform admin dashboard | `/admin` (+ `/admin/communities`, `/admin/users`, `/admin/reports`, `/admin/categories`) | Platform admin |

---

## 13. Key User Flows

**Member flow (from the brief)**
Visit → Register/Login → Select hometown → Join or create community → View feed → Post/share → Create/join events → Get notifications

**Community onboarding flow (the "onboarding module" deliverable)**
1. User fills "Request a community" form (name, location, description, category, rules)
2. Community saved with `status: pending`
3. Platform admin reviews in dashboard → approves/rejects
4. Requester becomes `community_admin`, gets a notification
5. Community appears in Explore; members can join (auto or approval-based)

**Join-request flow**
User clicks Join → Membership `pending` → Admin/mod notified → Approve/Reject → User notified

---

## 14. Suggested Folder Structure

```
hometown-hub/
├── client/                     # React (Vite)
│   ├── src/
│   │   ├── api/                # axios instance + API calls
│   │   ├── components/         # PostCard, EventCard, Navbar, Modal...
│   │   ├── context/            # AuthContext
│   │   ├── hooks/
│   │   ├── layouts/            # MainLayout, AdminLayout
│   │   ├── pages/              # one folder per page
│   │   ├── routes/             # ProtectedRoute, AdminRoute
│   │   └── utils/
│   └── package.json
├── server/                     # Express
│   ├── src/
│   │   ├── config/             # db.js, cloudinary.js
│   │   ├── controllers/
│   │   ├── middleware/         # auth, roles, upload, errorHandler, rateLimit
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/           # notificationService
│   │   ├── validators/
│   │   ├── seed/               # sample communities, users, posts
│   │   └── app.js / server.js
│   └── package.json
├── docs/                       # PRD, technical doc, API collection, screenshots
└── README.md
```

---

## 15. Build Plan (≈4 weeks)

No deadline is stated on the page — adjust to your actual submission date.

### Week 1 — Setup, Auth, Communities
- [ ] Write a 1–2 page PRD draft (use sections 2–6 of this file)
- [ ] Create GitHub repo, set up `client` and `server`
- [ ] MongoDB Atlas cluster, `.env` setup
- [ ] User model, register/login, JWT middleware, role middleware
- [ ] Profile with hometown fields
- [ ] Community model + request/create, browse/search, details page
- [ ] Seed script with sample communities (see section 17)

### Week 2 — Membership, Feed, Posts
- [ ] Membership model; join / request / approve / reject
- [ ] Post creation with Cloudinary image upload
- [ ] Feed with pagination, pinned announcements on top
- [ ] Likes, comments, share (copy link + counter)
- [ ] Moderation: hide/delete posts & comments, pin

### Week 3 — Events, Notifications, Admin
- [ ] Event CRUD + RSVP, upcoming/past lists
- [ ] Notification service (trigger on like, comment, join request, approval, new event, announcement)
- [ ] Notification bell + page
- [ ] Platform admin dashboard: stats cards, community approval queue, user management, reports, categories
- [ ] Report content flow

### Week 4 — Polish, Test, Deploy, Document
- [ ] Mobile-first responsive pass, loading/empty/error states
- [ ] Security: helmet, rate limiting, validation (express-validator/Zod), CORS
- [ ] Performance check (Lighthouse; aim for < 3 s load)
- [ ] Deploy backend (AWS/Render) and frontend (Vercel); set env vars
- [ ] Postman collection for all APIs
- [ ] Final PRD + technical documentation, README with screenshots, demo credentials
- [ ] Record a short demo video (optional but helpful)

---

## 16. KPIs → Admin Dashboard Widgets

| KPI | How to compute |
|---|---|
| Registered users | `User.countDocuments()` |
| Active communities | Communities with `status: approved` (and a post in last 30 days) |
| Daily active users (DAU) | Store `lastActiveAt` on User; count where it is today |
| Post & engagement rate | (likes + comments + shares) ÷ posts, per period |
| Event participation rate | total RSVPs ÷ (events × average members) or RSVPs per event |
| Community growth rate | New memberships this week vs last week (%) |

Show these as stat cards plus one or two simple charts (e.g. Recharts line chart of new users per day).

---

## 17. Sample Community Data (for seeding)

Fields from the brief: Community Name, City/Village, Description, Member Count, Created Date.

| Community Name | City / Village | Description | Member Count | Created Date |
|---|---|---|---|---|
| Nunna Village Connect | Nunna, Krishna Dt., AP | Updates, festivals and help for people from Nunna | 120 | 2026-10-05 |
| Guntur Diaspora Hub | Guntur, AP | Guntur natives living across India and abroad | 340 | 2026-09-18 |
| Tenali Townsfolk | Tenali, AP | Local news, events and alumni meetups | 210 | 2026-11-01 |
| Vijayawada Neighbours | Vijayawada, AP | City announcements, civic issues, volunteering | 560 | 2026-08-22 |
| Mangalagiri Community Circle | Mangalagiri, AP | Temple festivals, local culture and traditions | 95 | 2026-11-12 |

(Replace with any places you like; also seed 5–10 users, posts and 2–3 events so the demo looks alive.)

---

## 18. Submission Checklist

- [ ] **Functional web application** — live URL works, all P0 features done
- [ ] **Admin dashboard** — platform admin + community management screens
- [ ] **Onboarding module** — community request/approval flow + new-user hometown onboarding
- [ ] **PRD** — problem, objectives, personas, scope, features, user flows, KPIs, assumptions/constraints, future scope
- [ ] **Technical documentation** — architecture diagram, tech stack, data model, API reference, setup steps, env variables, deployment steps
- [ ] **Deployment-ready build** — `.env.example`, build scripts, README run instructions
- [ ] Demo credentials for: user, community admin, platform admin
- [ ] Screenshots / demo video in README

---

## 19. Assumptions, Constraints & Future Scope

**Assumptions:** users want local networking · moderators actively manage content · users have internet access

**Constraints:** content moderation is hard · users vary in digital literacy (keep UI simple, large buttons, clear labels) · Phase 1 scope is limited

**Future enhancements (mention in PRD, don't build now):** mobile app · local marketplace & classifieds · emergency alerts · multi-language support (e.g. Telugu/Hindi) · local government update integration

---

## 20. Quick Start Commands

```bash
# Backend
mkdir hometown-hub && cd hometown-hub
mkdir server && cd server && npm init -y
npm i express mongoose bcryptjs jsonwebtoken cors helmet morgan dotenv \
      multer cloudinary express-validator express-rate-limit cookie-parser
npm i -D nodemon

# Frontend
cd .. && npm create vite@latest client -- --template react
cd client && npm i axios react-router-dom
npm i -D tailwindcss @tailwindcss/vite
```

**server/.env.example**
```
PORT=5000
MONGO_URI=
JWT_SECRET=
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

**client/.env.example**
```
VITE_API_URL=http://localhost:5000/api/v1
```
