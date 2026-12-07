<div align="center">

<img src="client/public/favicon.svg" width="72" alt="Hometown Hub logo" />

# Hometown Hub

**Your hometown, one tap away.**

A digital community platform where people from the same city, town or village connect, share local updates, and organise events, wherever they live now.

`React 19` · `Vite` · `Tailwind CSS 4` · `TanStack Query` · `Framer Motion` · `Node.js` · `Express 5` · `MongoDB` · `JWT` · `Zod` · `Vitest`

</div>

![Landing page](docs/screenshots/landing.jpg)

---

## Why

People who move away for work or study lose touch with home. Hometown conversations get scattered across WhatsApp groups where announcements get buried and events are hard to organise. Hometown Hub gives every city, town and village one structured place for news, discussions, announcements and events, with real moderation.

## Features

**For members**
- Email and password accounts (JWT in an httpOnly cookie), guided onboarding: pick your hometown, then join communities suggested for it
- Explore and search communities by name, place, state or category; join instantly or request to join private ones
- Request a brand new community through a four-step wizard (reviewed by a platform admin)
- Personal home feed plus a feed per community with pinned announcements on top and infinite scroll
- Post text, up to 4 photos, tags and categories; like, comment and share; post in three taps from anywhere with the quick-post button
- Create events (in person or online), RSVP with capacity limits, add to Google Calendar or download an .ics file
- In-app notifications for likes, comments, join requests and approvals, new events, announcements and report outcomes
- Report posts, comments, users or communities
- Profile with hometown, current city, bio, photo and cover; light and dark themes

**For community moderators and admins**
- Approve or reject join requests one by one or all at once, remove or ban members, promote moderators and admins
- Edit description, rules, tags, privacy and cover
- Pin announcements, hide or delete posts and comments, handle reports raised in their community

**For the platform admin**
- KPI dashboard: users, active communities, daily and weekly active users, engagement rate, event participation, community growth, with 30-day charts
- Community approval queue with rejection reasons
- User management (suspend, reactivate, change role), abuse reports with one-click actions, category and tag management

**Quality**
- 404 automated API integration tests; every requirement in the brief verified with live evidence ([checklist](docs/REQUIREMENTS_CHECKLIST.md)); atomic counters so concurrent likes and RSVPs never double count or overbook
- Helmet, CORS whitelist, rate limiting, Zod validation on every input, NoSQL-injection protection, bcrypt
- Skeletons, empty states and retry-able errors on every screen; optimistic updates with rollback; error boundary; lazy-loaded routes
- Mobile-first responsive design with a bottom navigation bar on phones; accessible keyboard and screen reader support

## Screenshots

| Home feed | Community |
|---|---|
| ![Home feed](docs/screenshots/home.png) | ![Community](docs/screenshots/community-feed.png) |

| Event | Admin dashboard |
|---|---|
| ![Event detail](docs/screenshots/event-detail.png) | ![Admin dashboard](docs/screenshots/admin-dashboard.png) |

| Explore | Manage community |
|---|---|
| ![Explore](docs/screenshots/explore-member.png) | ![Manage community](docs/screenshots/manage-community.png) |

| Post and comments | Request a community (onboarding module) |
|---|---|
| ![Post detail](docs/screenshots/post-detail.png) | ![Request a community](docs/screenshots/community-request.png) |

| New-member onboarding (pick your hometown) | Notifications |
|---|---|
| ![Onboarding](docs/screenshots/onboarding.png) | ![Notifications](docs/screenshots/notifications.png) |

| Log in with demo accounts | Admin community approvals |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Admin communities](docs/screenshots/admin-communities.png) |

| Dark mode | Dark landing |
|---|---|
| ![Dark mode](docs/screenshots/d-community.png) | ![Dark landing](docs/screenshots/d-landing.png) |

| Mobile home | Mobile community | Mobile landing |
|---|---|---|
| <img src="docs/screenshots/m-home.png" width="260" alt="Mobile home" /> | <img src="docs/screenshots/m-community.png" width="260" alt="Mobile community" /> | <img src="docs/screenshots/m-landing.png" width="260" alt="Mobile landing" /> |

## Demo accounts

Run `npm run seed` first. All seeded passwords are shown below.

| Role | Email | Password | What to try |
|---|---|---|---|
| Platform admin | `admin@hometownhub.dev` | `Admin@123` | `/admin`: approve the pending community requests, resolve reports |
| Community admin | `priya@hometownhub.dev` | `Demo@123` | Guntur Diaspora Hub → Manage: approve join requests, promote members |
| Moderator | `kiran@hometownhub.dev` | `Demo@123` | Hide or pin posts in Guntur Diaspora Hub |
| Member | `ravi@hometownhub.dev` | `Demo@123` | Feed, likes, comments, RSVPs, notifications |

The login page also has one-click demo buttons. On a public deploy, set `DEMO_MODE=true` (already set in `render.yaml` and `docker-compose.yml`) so visitors cannot change these accounts' passwords, roles or status.

## Quick start

Prerequisites: **Node.js 20.19+ or 22** and **MongoDB** (local install, Docker, or a free MongoDB Atlas cluster).

```bash
npm run install:all                     # installs root, server and client dependencies
cp server/.env.example server/.env      # set MONGO_URI if not using local MongoDB
cp client/.env.example client/.env
npm run seed                            # loads the demo data
npm run dev                             # API on http://localhost:5000, app on http://localhost:5173
```

Other scripts:

| Command | What it does |
|---|---|
| `npm test` | Runs the 404 API integration tests (in-memory MongoDB, no setup needed) |
| `npm run build` | Production build of the client into `client/dist` |
| `npm start` | Builds the client and serves the whole app from the API on port 5000 |

**Docker only:** create a `.env` file next to `docker-compose.yml` with `JWT_SECRET=<32+ random characters>`, run `docker compose up --build`, then `docker compose exec app node src/seed/seed.js --force`, and open http://localhost:5000.

## Deployment

The recommended setup is **Vercel** (client) + **Render** (API) + **MongoDB Atlas** + **Cloudinary** (images). Vercel proxies `/api` to the API so login cookies stay first-party.

1. Create a MongoDB Atlas cluster and a Cloudinary account.
2. On Render, create a Blueprint from this repo (`render.yaml`); set `MONGO_URI`, `CLIENT_URL` and the Cloudinary keys.
3. Seed the demo data from your machine: `cd server && MONGO_URI="<Atlas connection string>" npm run seed` (Render's free plan has no shell).
4. On Vercel, import the repo with root directory `client`, after pointing the rewrites in `client/vercel.json` at your Render URL.

On Render's free plan the API sleeps after 15 idle minutes and takes about a minute to wake, so open `/api/v1/health` once before a demo.

A single Docker image (`Dockerfile`) also runs the whole app on AWS App Runner, Elastic Beanstalk, Railway, Fly.io or any VM. Step-by-step instructions and every environment variable are in [docs/TECHNICAL.md](docs/TECHNICAL.md#11-deployment).

## Project structure

```
client/     React app (pages, design system, API layer)
server/     Express API (models, controllers, routes, validators, tests, seed)
docs/       PRD, technical docs, API contract, Postman collection, screenshots
```

## Documentation

| Document | Contents |
|---|---|
| [PRD](docs/PRD.md) | Problem, objectives, personas, scope, requirements, user flows, KPIs, assumptions, future scope |
| [Technical documentation](docs/TECHNICAL.md) | Architecture, tech stack, data model, permissions, API reference, security, setup, environment variables, deployment |
| [API contract](docs/API_CONTRACT.md) | Every endpoint with request and response shapes |
| [Postman collection](docs/Hometown_Hub.postman_collection.json) | 69 ready-to-run requests; "Log in" stores the token and created ids are saved for the next requests |
| [Requirements checklist](docs/REQUIREMENTS_CHECKLIST.md) | Every requirement in the brief, its status and where it lives |
| [Build plan](docs/PLAN.md) | How the project was built, phase by phase |
| [Image credits](docs/IMAGE_CREDITS.md) | Attribution for the freely licensed demo photos |

## Roadmap

Mobile apps · local marketplace and classifieds · emergency alerts · multi-language support (Telugu, Hindi) · real-time chat · email and push digests

---

<div align="center">
Built as a Unified Mentor project · Hometown Hub
</div>
