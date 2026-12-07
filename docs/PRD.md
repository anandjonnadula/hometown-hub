# Hometown Hub - Product Requirements Document

| | |
|---|---|
| **Product** | Hometown Hub, a digital community platform for cities, towns and villages |
| **Version** | 1.0 (Phase 1) |
| **Program** | Unified Mentor, Project ID 29756 |
| **Inspiration** | Nextdoor (hyperlocal social network) |
| **Status** | Built, tested and deployment ready |

---

## 1. Problem

People who move away for work or study gradually lose touch with their hometown. General social networks are too broad for local news and planning, so hometown conversation ends up scattered across dozens of WhatsApp groups. As a result:

- There is no dedicated home for hometown and local communities.
- Conversations are split across many chat groups where important messages get buried.
- There is no structured way to publish local announcements or organise events.
- Local issues, news and community initiatives get little visibility.
- It is hard to find and reconnect with people from the same place.

## 2. Objectives

**Primary**
1. Let people from the same city or village connect online.
2. Give each community one central place for updates and discussions.
3. Support local event organisation and announcements.
4. Strengthen community bonding and participation.

**Secondary**
1. Preserve local culture and traditions (festival updates, temple events, heritage).
2. Enable community-led initiatives and support groups (blood donation, volunteering).
3. Provide local news and alerts through pinned announcements.
4. Encourage collaboration within communities.

## 3. Personas

| Persona | Who they are | What they need |
|---|---|---|
| **Ravi, the migrant professional** (Member) | 29, software engineer in Bengaluru, grew up in Guntur | Hear hometown news, find people from home, attend festival meetups when visiting |
| **Priya, the community organiser** (Community admin) | 34, runs the Guntur Diaspora group, previously on WhatsApp | Approve genuine members, pin important updates, keep discussions respectful, run events |
| **Kiran, the volunteer moderator** (Moderator) | 26, active member trusted by the admin | Hide spam quickly, handle reports, help approve requests |
| **Anand, the platform operator** (Platform admin) | Runs Hometown Hub | Approve new communities, handle abuse, watch platform health and growth |
| **Lakshmi, the elder member** (Member, low digital literacy) | 58, lives in the village | Large buttons, clear labels, simple posting |

## 4. Scope

| In scope (Phase 1) | Out of scope |
|---|---|
| Responsive web platform (mobile first) | Native mobile apps |
| Community creation requests and membership | Paid advertisements |
| Posts, announcements and discussions | Advanced AI-based moderation |
| Event creation, RSVPs and management | Government / emergency alert integration |
| In-app notifications | Email / SMS / push notifications |
| Community and platform moderation | Marketplace and classifieds |

## 5. Roles

| Role | Scope | Summary |
|---|---|---|
| Guest | Global | Landing page, browse and search communities |
| Member (`user`) | Global | Profile, join communities, post, comment, like, share, RSVP, report |
| Moderator | Per community | Approve/reject join requests, hide/delete posts and comments, pin announcements, edit rules, handle community reports |
| Community admin | Per community | Everything a moderator can do, plus promote/demote members and moderators |
| Platform admin | Global | Approve community requests, manage users (suspend, change role), KPI dashboard, abuse reports, categories |

## 6. Functional requirements

Priority: **P0** must have, **P1** should have, **P2** nice to have. Every P0 and P1 item is implemented.

### 6.1 Members
| # | Requirement | Priority | Status |
|---|---|---|---|
| U1 | Register and log in with email and password (JWT) | P0 | Done |
| U2 | Profile with hometown details (village/city, district, state, current city, bio, photo, cover) | P0 | Done |
| U3 | Search, browse, join, or request creation of a city/village community | P0 | Done |
| U4 | Community feed of posts and updates (pinned first, infinite scroll) and a personal home feed | P0 | Done |
| U5 | Create posts with text, up to 4 images, announcements, tags and categories | P0 | Done |
| U6 | Like, comment and share posts | P0 | Done |
| U7 | Create and RSVP to community events (capacity aware) | P0 | Done |
| U8 | In-app notifications for community activity | P1 | Done |
| U9 | Report a post, comment, user or community | P1 | Done |

### 6.2 Community admins and moderators
| # | Requirement | Priority | Status |
|---|---|---|---|
| M1 | Approve or reject member join requests | P0 | Done |
| M2 | Write and manage community rules and details | P0 | Done |
| M3 | Moderate posts and comments (hide or delete) | P0 | Done |
| M4 | Pin important announcements | P0 | Done |
| M5 | Manage events and discussions | P1 | Done |
| M6 | Promote members to moderator or admin | P1 | Done |

### 6.3 Platform admin
| # | Requirement | Priority | Status |
|---|---|---|---|
| A1 | Approve community creation requests | P0 | Done |
| A2 | Manage users and moderators (suspend, change role) | P0 | Done |
| A3 | Monitor platform activity (KPI dashboard with charts) | P0 | Done |
| A4 | Handle abuse reports and disputes | P1 | Done |
| A5 | Manage content categories and tags | P1 | Done |

## 7. Non-functional requirements

| Area | Requirement | How it is met |
|---|---|---|
| Performance | Page load under 3 s; many concurrent users | Code-split routes, paginated feeds, indexed queries, compressed responses, lazy images, cached queries on the client |
| Security | Secure authentication and data privacy | bcrypt (cost 10), JWT in httpOnly cookie, role-based middleware, Zod validation on every input, rate limiting, helmet headers, CORS whitelist, NoSQL-injection sanitising, timing-safe login |
| Usability | Simple, intuitive, mobile first | Mobile bottom navigation, post in 3 taps from anywhere, clear empty states, large touch targets, light and dark themes |
| Scalability | Many cities and villages | Every post and event belongs to a community; stateless API; MongoDB Atlas; images on Cloudinary |
| Reliability | No crashes or blank screens | Error boundary, retry-able error states, optimistic updates with rollback, 404 automated API tests |
| Accessibility | Usable by everyone | Semantic HTML, labels, keyboard navigation, focus states, reduced-motion support |

## 8. Key user flows

**Member journey**
Visit, register, choose hometown (onboarding), join a suggested community or request a new one, read the feed, post and share, create or RSVP to events, receive notifications.

**Community onboarding (the "onboarding module")**
1. A member completes the four-step "Request a community" wizard (basics, location, rules and privacy, cover and review).
2. The community is saved with status `pending`.
3. A platform admin reviews it in the admin console and approves or rejects it (with a reason).
4. On approval the requester becomes the community admin and is notified.
5. The community appears in Explore; people join instantly (public) or after approval (approval required).

**New-member onboarding**
Register, set hometown and current city, add a photo and bio (optional), join communities suggested for that hometown.

**Join request**
Member clicks "Request to join", membership becomes `pending`, moderators are notified, a moderator approves or rejects, the member is notified.

**Report handling**
Member reports content, it appears for the community's moderators and the platform admin, who dismiss it or resolve it (hide content, delete content, or suspend the user); the reporter is notified.

## 9. KPIs

| KPI | Definition | Where |
|---|---|---|
| Registered users | Total accounts | Admin dashboard |
| Active communities | Approved communities with a post in the last 30 days | Admin dashboard |
| Daily / weekly active users | Users active today / in the last 7 days (`lastActiveAt`) | Admin dashboard |
| Engagement rate | (likes + comments + shares) per post, last 30 days | Admin dashboard |
| Event participation | Average RSVPs per event | Admin dashboard |
| Community growth | New memberships this week vs last week (%) | Admin dashboard |

The dashboard also charts daily signups, posts and memberships for 30 days, communities by category, and the top communities.

## 10. Assumptions and constraints

**Assumptions:** people want local networking; moderators actively manage their communities; users have internet access.

**Constraints:** content moderation is hard, so Phase 1 relies on community moderators and user reports; users vary in digital literacy, so the UI uses large buttons and plain language; Phase 1 scope is limited to the web.

## 11. Notes on the original brief

The brief appears to reuse text from another project template. It was interpreted as follows:

| Text in brief | Interpreted as |
|---|---|
| "Sample Pandit Data" | Sample **community** data (name, city/village, description, member count, created date). The five communities are seeded with the brief's names, places, descriptions and created dates; member counts are real, computed from the seeded memberships, so they are smaller than the brief's illustrative figures. |
| "Pandit onboarding module" | **Community onboarding module**: request, admin approval, plus new-member hometown onboarding |
| "supports concurrent bookings" | Supports concurrent **users and requests** |
| "REST APIs for service requests" | REST APIs for posts, community requests, membership status and notifications |

Typos in the brief ("communitie", "Moanitor") are corrected in this document.

**Deliberate deviations from the brief**

| Brief | What was built | Why |
|---|---|---|
| `POST /auth/logout` marked logged-in only | Logout is open and idempotent | An expired or suspended session can always clear its cookie |
| `GET /communities/:id/posts` marked logged-in only | Posts of public communities can be read through the API without logging in; the web app still asks guests to log in | Keeps shared post links cheap to resolve; private (approval required) communities stay members-only |
| JWT logout | Logout clears the cookie; tokens are stateless and expire after `JWT_EXPIRES_IN` | Changing the password revokes every session through a token version |

The complete requirement-by-requirement verification is in [REQUIREMENTS_CHECKLIST.md](REQUIREMENTS_CHECKLIST.md).

## 12. Future scope

- Native mobile apps
- Local marketplace and classifieds
- Emergency alerts and local government updates
- Multi-language support (Telugu, Hindi and more)
- Real-time chat and live notifications over WebSockets
- Email and push notification digests
