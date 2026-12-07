/* eslint-disable no-console, no-await-in-loop */
/**
 * Seeds the database with realistic, reproducible demo data.
 *   npm run seed              (refuses to run when NODE_ENV=production)
 *   npm run seed -- --force   (allows production; wipes everything!)
 */
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User, Community, Membership, Post, Comment, Event, Notification, Report, Category } from '../models/index.js';
import { slugify } from '../utils/slugify.js';
import { seedImage } from './images.js';
import {
  DEMO_PASSWORD,
  ADMIN_PASSWORD,
  HOMETOWNS,
  GENERATED_HOMETOWN_PLAN,
  CURRENT_CITIES,
  FIRST_NAMES,
  LAST_NAMES,
  BIO_TEMPLATES,
  DEMO_USERS,
  CATEGORIES,
  COMMUNITIES,
  REQUESTED_COMMUNITIES,
  POSTS,
  COMMENTS_BY_CATEGORY,
  RUDE_COMMENT,
  EVENTS,
} from './data.js';

const ALL_MODELS = { User, Community, Membership, Post, Comment, Event, Notification, Report, Category };

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.now();
const IST_OFFSET = 5.5 * HOUR;

/* ------------------------------------------------------------------ */
/* Deterministic randomness (mulberry32)                               */
/* ------------------------------------------------------------------ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261202);
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const chance = (p) => rand() < p;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const sample = (arr, n) => shuffle(arr).slice(0, Math.max(0, Math.min(n, arr.length)));
const between = (from, to) => (to <= from ? from : from + Math.floor(rand() * (to - from)));
const oid = () => new mongoose.Types.ObjectId();
const sid = (x) => String(x?._id ?? x);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exitCode = 1;
}

/** Inserts docs then forces createdAt/updatedAt to the values we computed (timestamps would otherwise win). */
async function insertWithDates(Model, docs) {
  if (!docs.length) return;
  await Model.insertMany(docs, { ordered: true });
  const ops = docs
    .filter((d) => d.createdAt)
    .map((d) => ({
      updateOne: {
        filter: { _id: d._id },
        update: { $set: { createdAt: d.createdAt, updatedAt: d.updatedAt || d.createdAt } },
      },
    }));
  if (ops.length) await Model.collection.bulkWrite(ops, { ordered: false });
}

/** Start time at a given local IST hour, `inDays` days from now. */
function istDateTime(inDays, hour) {
  const base = new Date(NOW + inDays * DAY + IST_OFFSET);
  const utcMidnightOfIstDay = Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate());
  return new Date(utcMidnightOfIstDay + hour * HOUR - IST_OFFSET);
}

/** Real photos for demo content; '' lets the app render its generated cover. */
const IMAGE_ALIASES = { 'nunna-muggulu': 'sankranti-muggulu-competition' };
const imageFor = (key) => seedImage(key) || seedImage(IMAGE_ALIASES[key]);
const DEMO_COVERS = { admin: 'nunna-village-connect', priya: 'vijayawada-neighbours', kiran: 'kakinada-coastal-collective', ravi: 'guntur-diaspora-hub' };

/* ------------------------------------------------------------------ */
/* Build users                                                         */
/* ------------------------------------------------------------------ */

async function buildUsers() {
  const [demoHash, adminHash] = await Promise.all([User.hashPassword(DEMO_PASSWORD), User.hashPassword(ADMIN_PASSWORD)]);
  const users = [];
  const byKey = {};

  for (const d of DEMO_USERS) {
    const u = {
      _id: oid(),
      key: d.key,
      name: d.name,
      email: d.email,
      passwordHash: d.password === ADMIN_PASSWORD ? adminHash : demoHash,
      avatarUrl: `https://i.pravatar.cc/300?img=${d.avatar}`,
      coverUrl: imageFor(DEMO_COVERS[d.key]),
      bio: d.bio,
      hometown: d.hometown,
      currentCity: d.currentCity,
      role: d.role || 'user',
      status: 'active',
      onboarded: true,
      lastActiveAt: new Date(NOW - randInt(1, 30) * MINUTE),
      createdAt: new Date(NOW - d.joinedDaysAgo * DAY),
      demo: true,
    };
    users.push(u);
    byKey[d.key] = u;
  }

  const usedAvatars = new Set(DEMO_USERS.map((d) => d.avatar));
  const avatarPool = Array.from({ length: 70 }, (_, i) => i + 1).filter((n) => !usedAvatars.has(n));

  GENERATED_HOMETOWN_PLAN.forEach((homeKey, i) => {
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 7 + 3) % LAST_NAMES.length];
    const hometown = HOMETOWNS[homeKey];
    const currentCity = CURRENT_CITIES[i % CURRENT_CITIES.length];
    const home = hometown.village || hometown.city;
    const bio = BIO_TEMPLATES[i % BIO_TEMPLATES.length].replaceAll('{home}', home).replaceAll('{city}', currentCity);
    users.push({
      _id: oid(),
      key: `gen${i}`,
      homeKey,
      name: `${first} ${last}`,
      email: `${first}.${last}${i + 1}@example.com`.toLowerCase(),
      passwordHash: demoHash,
      avatarUrl: `https://i.pravatar.cc/300?img=${avatarPool[i % avatarPool.length]}`,
      coverUrl: '',
      bio,
      hometown,
      currentCity,
      role: 'user',
      status: 'active',
      onboarded: true,
      lastActiveAt: new Date(NOW - randInt(5, 60 * 24 * 9) * MINUTE),
      // Every sixth member signed up during the last week, so weekly KPIs show real growth.
      createdAt: new Date(NOW - (i % 6 === 5 ? randInt(0, 6) : randInt(8, 125)) * DAY - randInt(0, 23) * HOUR),
      demo: false,
    });
  });

  for (const u of users) u.homeKey = u.homeKey || Object.keys(HOMETOWNS).find((k) => HOMETOWNS[k] === u.hometown);
  return { users, byKey };
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function seed() {
  const force = process.argv.includes('--force');
  if (env.isProd && !force) {
    fail('Refusing to seed a production database. Re-run with --force if you really want to wipe it.');
    return;
  }
  if (!env.mongoUri) {
    fail('No MongoDB connection string. Set MONGO_URI in server/.env.');
    return;
  }

  const safeUri = env.mongoUri.replace(/\/\/([^@/]+)@/, '//***@');
  console.log(`\n🌱 Seeding Hometown Hub\n   database: ${safeUri}\n`);
  await connectDB(env.mongoUri);

  /* ---------- wipe ---------- */
  for (const Model of Object.values(ALL_MODELS)) {
    await Model.deleteMany({});
  }
  for (const Model of Object.values(ALL_MODELS)) {
    await Model.init();
    await Model.syncIndexes();
  }
  console.log('   ✓ cleared collections and synced indexes');

  /* ---------- categories ---------- */
  const categoryDocs = CATEGORIES.map((c) => ({
    _id: oid(),
    name: c.name,
    slug: slugify(c.name),
    type: c.type,
    description: c.description,
    icon: c.icon,
    isActive: true,
    createdAt: new Date(NOW - 150 * DAY),
  }));

  /* ---------- users ---------- */
  const { users, byKey } = await buildUsers();
  const userById = new Map(users.map((u) => [sid(u), u]));
  const generated = users.filter((u) => !u.demo);
  const usersByHome = {};
  for (const u of generated) (usersByHome[u.homeKey] ||= []).push(u);
  const bengaluruUsers = generated.filter((u) => u.currentCity === 'Bengaluru');

  /* ---------- communities ---------- */
  const communities = [];
  const communityBySlug = {};
  const memberships = [];
  const membersOf = {}; // slug -> Map(userId -> membership)

  function resolveRef(ref, def) {
    if (typeof ref === 'string') return byKey[ref];
    if (ref.native !== undefined) return usersByHome[def.homeKey][ref.native];
    if (ref.bengaluru !== undefined) return bengaluruUsers[ref.bengaluru];
    if (ref.home) return usersByHome[ref.home][0];
    throw new Error(`Unknown user reference ${JSON.stringify(ref)}`);
  }

  /** Makes sure a user existed before a given date (accounts must predate their activity). */
  function ensureUserBefore(user, date) {
    const limit = new Date(date.getTime() - randInt(1, 5) * DAY);
    if (user.createdAt > limit) user.createdAt = limit;
  }

  for (const def of COMMUNITIES) {
    const briefDate = new Date(def.createdAt).getTime();
    const createdAt = new Date(Math.min(briefDate, NOW - 7 * DAY));
    const admin = resolveRef(def.admin, def);
    const mods = def.moderators.map((m) => resolveRef(m, def));
    ensureUserBefore(admin, createdAt);

    const community = {
      _id: oid(),
      name: def.name,
      slug: def.slug,
      description: def.description,
      coverImageUrl: imageFor(def.slug),
      location: def.location,
      category: def.category,
      tags: def.tags,
      rules: def.rules,
      privacy: def.privacy,
      status: 'approved',
      rejectionReason: '',
      createdBy: admin._id,
      memberCount: 0,
      postCount: 0,
      lastActivityAt: createdAt,
      createdAt,
    };
    communities.push(community);
    communityBySlug[def.slug] = community;
    const members = new Map();
    membersOf[def.slug] = members;

    const addMembership = (user, role, joinedAt) => {
      if (members.has(sid(user))) return members.get(sid(user));
      ensureUserBefore(user, joinedAt);
      const m = {
        _id: oid(),
        user: user._id,
        community: community._id,
        role,
        status: 'approved',
        joinedAt,
        requestedAt: new Date(joinedAt.getTime() - (def.privacy === 'approval_required' ? randInt(2, 30) * HOUR : 0)),
        createdAt: new Date(joinedAt.getTime() - (def.privacy === 'approval_required' ? randInt(2, 30) * HOUR : 0)),
      };
      members.set(sid(user), m);
      memberships.push(m);
      return m;
    };

    addMembership(admin, 'admin', createdAt);
    mods.forEach((u, i) => addMembership(u, 'moderator', new Date(createdAt.getTime() + (i + 1) * randInt(6, 40) * HOUR)));

    const joinWindow = (user) => {
      const hi = NOW - 6 * HOUR;
      const lo = Math.min(Math.max(createdAt.getTime() + 2 * HOUR, user.createdAt.getTime() + DAY), hi - HOUR);
      // About a quarter of joins happen in the last week so growth KPIs reflect an active platform.
      if (lo < hi - 7 * DAY && chance(0.25)) return between(hi - 7 * DAY, hi);
      return between(lo, hi);
    };
    for (const key of def.include) addMembership(byKey[key], 'member', new Date(joinWindow(byKey[key])));

    const isNative = (u) => (def.currentCity ? u.currentCity === def.currentCity : def.natives.includes(u.homeKey));
    const candidates = generated.filter((u) => !members.has(sid(u)));
    const chosen = candidates.filter((u) => chance(isNative(u) ? def.nativeChance : def.extraChance));

    // keep communities between 8 and 30 members
    const room = 30 - members.size;
    let finalPick = chosen.slice(0, Math.max(0, room));
    const minNeeded = 8 - members.size - finalPick.length;
    if (minNeeded > 0) {
      const rest = candidates.filter((u) => !finalPick.includes(u));
      finalPick = finalPick.concat(sample(rest, minNeeded));
    }
    for (const u of finalPick) addMembership(u, 'member', new Date(joinWindow(u)));
  }

  /* ---------- pending join requests, banned member ---------- */
  const pendingRequests = { 'guntur-diaspora-hub': 4, 'mangalagiri-community-circle': 3 };
  const bannedSlug = 'vijayawada-neighbours';
  const bannedPool = generated.filter((u) => !membersOf[bannedSlug].has(sid(u)));
  const bannedUser = bannedPool[bannedPool.length - 1];
  {
    const community = communityBySlug[bannedSlug];
    const joinedAt = new Date(community.createdAt.getTime() + 20 * DAY);
    ensureUserBefore(bannedUser, joinedAt);
    const m = {
      _id: oid(),
      user: bannedUser._id,
      community: community._id,
      role: 'member',
      status: 'banned',
      joinedAt,
      requestedAt: joinedAt,
      createdAt: joinedAt,
    };
    memberships.push(m);
    membersOf[bannedSlug].set(sid(bannedUser), m);
  }

  const pendingBySlug = {};
  for (const [slug, count] of Object.entries(pendingRequests)) {
    const community = communityBySlug[slug];
    const pool = generated.filter((u) => !membersOf[slug].has(sid(u)) && u !== bannedUser);
    pendingBySlug[slug] = [];
    for (const u of sample(pool, count)) {
      const requestedAt = new Date(NOW - randInt(2, 96) * HOUR);
      ensureUserBefore(u, requestedAt);
      const m = {
        _id: oid(),
        user: u._id,
        community: community._id,
        role: 'member',
        status: 'pending',
        requestedAt,
        createdAt: requestedAt,
      };
      memberships.push(m);
      pendingBySlug[slug].push(m);
    }
  }

  /* ---------- requested (pending / rejected) communities ---------- */
  for (const def of REQUESTED_COMMUNITIES) {
    const creator = resolveRef(def.createdBy, def);
    const createdAt = new Date(NOW - def.daysAgo * DAY - randInt(1, 8) * HOUR);
    ensureUserBefore(creator, createdAt);
    const community = {
      _id: oid(),
      name: def.name,
      slug: def.slug,
      description: def.description,
      coverImageUrl: imageFor(def.slug),
      location: def.location,
      category: def.category,
      tags: def.tags,
      rules: def.rules,
      privacy: def.privacy,
      status: def.status,
      rejectionReason: def.rejectionReason || '',
      createdBy: creator._id,
      memberCount: 0,
      postCount: 0,
      lastActivityAt: createdAt,
      createdAt,
      updatedAt: def.status === 'rejected' ? new Date(createdAt.getTime() + 20 * HOUR) : createdAt,
    };
    communities.push(community);
    communityBySlug[def.slug] = community;
  }

  /* ---------- posts, likes, comments ---------- */
  const posts = [];
  const comments = [];
  const postMeta = []; // { post, def, community }

  const approvedMembers = (slug) => [...membersOf[slug].values()].filter((m) => m.status === 'approved');

  /** Pulls a membership's joinedAt earlier when needed so authors were members before posting. */
  function ensureMemberBefore(slug, user, date) {
    const m = membersOf[slug].get(sid(user));
    if (!m) throw new Error(`${user.name} is not a member of ${slug}`);
    const community = communityBySlug[slug];
    if (m.joinedAt > date) {
      const earliest = community.createdAt.getTime() + HOUR;
      const joined = new Date(Math.max(earliest, date.getTime() - randInt(1, 4) * DAY));
      m.joinedAt = joined;
      m.requestedAt = joined;
      m.createdAt = joined;
      ensureUserBefore(user, joined);
    }
  }

  for (const def of POSTS) {
    const community = communityBySlug[def.c];
    const members = approvedMembers(def.c);
    const adminM = members.find((m) => m.role === 'admin');
    const modM = members.find((m) => m.role === 'moderator') || adminM;

    let author;
    if (def.by === 'admin') author = userById.get(sid(adminM.user));
    else if (def.by === 'mod') author = userById.get(sid(modM.user));
    else if (def.by === 'banned') author = bannedUser;
    else if (def.by === 'member') {
      const plain = members.filter((m) => m.role === 'member' && !userById.get(sid(m.user)).demo);
      author = userById.get(sid(pick(plain).user));
    } else author = byKey[def.by];

    const earliest = community.createdAt.getTime() + 3 * HOUR;
    const createdAt = new Date(Math.max(earliest, NOW - def.daysAgo * DAY - randInt(0, 10) * HOUR - randInt(0, 59) * MINUTE));
    if (def.by !== 'banned') ensureMemberBefore(def.c, author, createdAt);
    else ensureUserBefore(author, createdAt);

    const likePool = members.filter((m) => sid(m.user) !== sid(author._id) && userById.get(sid(m.user)).role !== 'platform_admin');
    const likeTarget = Math.round((def.likes || 0) * members.length * (0.6 + rand() * 0.4));
    const likes = sample(likePool, likeTarget).map((m) => m.user);

    const images = def.images
      ? [imageFor(def.imageSeed)].filter(Boolean)
      : [];

    const post = {
      _id: oid(),
      community: community._id,
      author: author._id,
      type: def.type || 'post',
      content: def.content,
      images,
      tags: def.tags || [],
      category: def.cat || '',
      likes,
      likeCount: likes.length,
      commentCount: 0,
      shareCount: def.pinned ? randInt(3, 14) : randInt(0, 6),
      isPinned: Boolean(def.pinned),
      isHidden: Boolean(def.hidden),
      createdAt,
      updatedAt: createdAt,
    };
    if (!def.pinned && !def.hidden && chance(0.1)) {
      post.editedAt = new Date(Math.min(NOW - 10 * MINUTE, createdAt.getTime() + randInt(10, 90) * MINUTE));
      post.updatedAt = post.editedAt;
    }
    posts.push(post);
    postMeta.push({ post, def, community, author });

    // comments
    const commentCount = def.comments || 0;
    if (commentCount) {
      const pool = shuffle([...(COMMENTS_BY_CATEGORY[def.cat] || []), ...sample(COMMENTS_BY_CATEGORY.generic, 3)]);
      const commenters = shuffle(
        members.filter((m) => sid(m.user) !== sid(author._id) && userById.get(sid(m.user)).role !== 'platform_admin')
      );
      const span = Math.max(30 * MINUTE, Math.min(3 * DAY, NOW - createdAt.getTime() - 5 * MINUTE));
      const times = Array.from({ length: commentCount }, () => createdAt.getTime() + randInt(5, 100) * MINUTE + Math.floor(rand() * span))
        .map((t) => Math.min(t, NOW - randInt(2, 30) * MINUTE))
        .sort((a, b) => a - b);
      for (let i = 0; i < commentCount && i < commenters.length; i += 1) {
        const isAuthorReply = i === commentCount - 1 && commentCount >= 4;
        const commenter = isAuthorReply ? author : userById.get(sid(commenters[i].user));
        const content = isAuthorReply ? 'Thank you all for the responses! This is why I love this community. 🙏' : pool[i % pool.length];
        const at = new Date(times[i]);
        if (!isAuthorReply) ensureMemberBefore(def.c, commenter, at);
        comments.push({
          _id: oid(),
          post: post._id,
          community: community._id,
          author: commenter._id,
          content,
          isHidden: false,
          createdAt: at,
        });
        post.commentCount += 1;
      }
    }
  }

  // The rude comment that gets reported (Guntur Diaspora Hub, on the home-nursing help post)
  const helpMeta = postMeta.find((p) => p.def.c === 'guntur-diaspora-hub' && p.def.cat === 'Help & Support' && p.def.tags.includes('parents'));
  const rudeAuthorM = approvedMembers('guntur-diaspora-hub').find(
    (m) => m.role === 'member' && !userById.get(sid(m.user)).demo && sid(m.user) !== sid(helpMeta.author._id)
  );
  const rudeComment = {
    _id: oid(),
    post: helpMeta.post._id,
    community: helpMeta.community._id,
    author: rudeAuthorM.user,
    content: RUDE_COMMENT,
    isHidden: false,
    createdAt: new Date(Math.min(NOW - 3 * HOUR, helpMeta.post.createdAt.getTime() + 26 * HOUR)),
  };
  ensureMemberBefore('guntur-diaspora-hub', userById.get(sid(rudeAuthorM.user)), rudeComment.createdAt);
  comments.push(rudeComment);
  helpMeta.post.commentCount += 1;

  /* ---------- events ---------- */
  const events = [];
  const eventBySlug = {};
  const forceAttend = {
    'guntur-diaspora-online-reunion': ['ravi', 'priya'],
    'punnami-ghat-cleanup-drive': ['ravi'],
    'sankranti-sambaralu-bengaluru': ['ravi', 'priya'],
    'diwali-meet-bengaluru': ['ravi', 'priya'],
    'tenali-premier-league': ['ravi'],
  };

  for (const def of EVENTS) {
    const community = communityBySlug[def.c];
    const members = approvedMembers(def.c);
    const adminM = members.find((m) => m.role === 'admin');
    const modM = members.find((m) => m.role === 'moderator') || adminM;
    const creator =
      def.by === 'admin' ? userById.get(sid(adminM.user)) : def.by === 'mod' ? userById.get(sid(modM.user)) : byKey[def.by];

    const start = istDateTime(def.inDays, def.hour);
    const end = new Date(start.getTime() + def.durationHours * HOUR);
    const createdAt =
      def.inDays < 0
        ? new Date(Math.max(community.createdAt.getTime() + DAY, start.getTime() - randInt(10, 20) * DAY))
        : new Date(Math.max(community.createdAt.getTime() + DAY, NOW - randInt(1, 9) * DAY - randInt(0, 12) * HOUR));
    ensureMemberBefore(def.c, creator, createdAt);

    const forced = (forceAttend[def.slug] || []).map((k) => byKey[k]).filter((u) => membersOf[def.c].has(sid(u)));
    const target = def.attendCount ?? Math.round((def.attendRatio || 0.5) * members.length);
    const capped = def.capacity > 0 ? Math.min(target, def.capacity) : target;
    const fixed = [creator, ...forced.filter((u) => sid(u) !== sid(creator))];
    const others = members
      .map((m) => userById.get(sid(m.user)))
      .filter((u) => !fixed.some((f) => sid(f) === sid(u)) && u.role !== 'platform_admin' && u.key !== 'ravi');
    const attendees = [...fixed, ...sample(others, capped - fixed.length)].slice(0, def.capacity > 0 ? def.capacity : undefined);

    const event = {
      _id: oid(),
      community: community._id,
      createdBy: creator._id,
      title: def.title,
      description: def.description,
      coverImageUrl: imageFor(def.slug),
      venue: def.venue || '',
      isOnline: Boolean(def.isOnline),
      meetingLink: def.meetingLink || '',
      startDateTime: start,
      endDateTime: end,
      capacity: def.capacity,
      attendees: attendees.map((u) => u._id),
      attendeeCount: attendees.length,
      status: def.status || 'upcoming',
      createdAt,
      updatedAt: def.status === 'cancelled' ? new Date(NOW - randInt(3, 30) * HOUR) : createdAt,
    };
    events.push(event);
    eventBySlug[def.slug] = event;
  }

  /* ---------- reports ---------- */
  const reports = [];
  const findPost = (key) => postMeta.find((p) => p.def.reportKey === key);
  const misinfo = findPost('misinfo');
  const spamOpen = findPost('spam-open');
  const spamHidden = findPost('spam-hidden');
  const gdhMembers = approvedMembers('guntur-diaspora-hub').map((m) => userById.get(sid(m.user)));
  const vjaMembers = approvedMembers('vijayawada-neighbours').map((m) => userById.get(sid(m.user)));
  const plainOf = (list, excludeIds) => list.filter((u) => !u.demo && u.role !== 'platform_admin' && !excludeIds.includes(sid(u)));

  const misinfoReporter = plainOf(gdhMembers, [sid(misinfo.author)])[2];
  reports.push({
    _id: oid(),
    reporter: misinfoReporter._id,
    targetType: 'post',
    targetId: misinfo.post._id,
    community: misinfo.community._id,
    reason: 'misinformation',
    details: 'This is a fake forward. There is no such official announcement and it is scaring parents of people working in the Gulf.',
    status: 'open',
    createdAt: new Date(Math.min(NOW - 2 * HOUR, misinfo.post.createdAt.getTime() + 3 * HOUR)),
  });

  reports.push({
    _id: oid(),
    reporter: helpMeta.author._id,
    targetType: 'comment',
    targetId: rudeComment._id,
    community: helpMeta.community._id,
    reason: 'harassment',
    details: 'I only asked for recommendations for my mother. This reply is rude and uncalled for.',
    status: 'open',
    createdAt: new Date(Math.min(NOW - HOUR, rudeComment.createdAt.getTime() + 2 * HOUR)),
  });

  const spamReporter = plainOf(vjaMembers, [sid(spamOpen.author)])[1];
  reports.push({
    _id: oid(),
    reporter: spamReporter._id,
    targetType: 'post',
    targetId: spamOpen.post._id,
    community: spamOpen.community._id,
    reason: 'spam',
    details: 'Same shop posts this every few days with different wording. Looks like advertising, not a neighbour selling furniture.',
    status: 'open',
    createdAt: new Date(Math.min(NOW - 4 * HOUR, spamOpen.post.createdAt.getTime() + 6 * HOUR)),
  });

  const vjaMod = approvedMembers('vijayawada-neighbours').find((m) => m.role === 'moderator');
  const resolvedAt = new Date(spamHidden.post.createdAt.getTime() + 9 * HOUR);
  const resolvedReport = {
    _id: oid(),
    reporter: byKey.ravi._id,
    targetType: 'post',
    targetId: spamHidden.post._id,
    community: spamHidden.community._id,
    reason: 'spam',
    details: 'Classic work-from-home scam asking for a registration fee.',
    status: 'resolved',
    resolution: 'Thanks for flagging this. We hid the post and banned the account for repeated scam posts.',
    resolvedBy: vjaMod.user,
    resolvedAt,
    createdAt: new Date(spamHidden.post.createdAt.getTime() + 2 * HOUR),
    updatedAt: resolvedAt,
  };
  reports.push(resolvedReport);
  spamHidden.post.updatedAt = resolvedAt;

  /* ---------- notifications ---------- */
  const notifications = [];
  const nameOf = (id) => userById.get(sid(id)).name;
  const snippet = (text, n = 60) => (text.length > n ? `${text.slice(0, n - 1).trim()}...` : text);
  const clampPast = (t) => new Date(Math.min(t, NOW - randInt(3, 40) * MINUTE));
  const addNote = (recipient, n) => notifications.push({ _id: oid(), recipient: recipient._id, isRead: false, ...n });

  function notesForAuthor(user, { likes: likeLimit, comments: commentLimit }) {
    const mine = postMeta.filter((p) => sid(p.author) === sid(user) && !p.post.isHidden);
    let likeNotes = 0;
    for (const p of mine) {
      for (const liker of p.post.likes.slice(0, 2)) {
        if (likeNotes >= likeLimit) break;
        addNote(user, {
          actor: liker,
          type: 'like',
          message: `${nameOf(liker)} liked your post`,
          link: `/posts/${p.post._id}`,
          refModel: 'Post',
          refId: p.post._id,
          createdAt: clampPast(p.post.createdAt.getTime() + randInt(20, 600) * MINUTE),
        });
        likeNotes += 1;
      }
    }
    const theirComments = comments
      .filter((c) => mine.some((p) => sid(p.post) === sid(c.post)) && sid(c.author) !== sid(user))
      .slice(0, commentLimit);
    for (const c of theirComments) {
      addNote(user, {
        actor: c.author,
        type: 'comment',
        message: `${nameOf(c.author)} commented on your post: "${snippet(c.content)}"`,
        link: `/posts/${c.post}`,
        refModel: 'Post',
        refId: c.post,
        createdAt: clampPast(c.createdAt.getTime() + MINUTE),
      });
    }
  }

  function eventNote(user, slug) {
    const e = eventBySlug[slug];
    const c = communities.find((x) => sid(x) === sid(e.community));
    addNote(user, {
      actor: e.createdBy,
      type: 'new_event',
      message: `New event in ${c.name}: ${e.title}`,
      link: `/events/${e._id}`,
      refModel: 'Event',
      refId: e._id,
      createdAt: clampPast(e.createdAt.getTime() + MINUTE),
    });
  }

  function announcementNote(user, slug) {
    const p = postMeta.find((x) => x.def.c === slug && x.def.type === 'announcement' && x.def.daysAgo < 10);
    addNote(user, {
      actor: p.author._id,
      type: 'announcement',
      message: `${p.author.name} posted an announcement in ${p.community.name}`,
      link: `/posts/${p.post._id}`,
      refModel: 'Post',
      refId: p.post._id,
      createdAt: clampPast(p.post.createdAt.getTime() + MINUTE),
    });
  }

  // Ravi
  const ravi = byKey.ravi;
  notesForAuthor(ravi, { likes: 5, comments: 4 });
  const mangalagiri = communityBySlug['mangalagiri-community-circle'];
  const raviMangalagiri = membersOf['mangalagiri-community-circle'].get(sid(ravi));
  addNote(ravi, {
    actor: mangalagiri.createdBy,
    type: 'join_approved',
    message: `Your request to join ${mangalagiri.name} was approved. Welcome!`,
    link: `/c/${mangalagiri.slug}`,
    refModel: 'Community',
    refId: mangalagiri._id,
    createdAt: clampPast(raviMangalagiri.joinedAt.getTime()),
  });
  ['guntur-diaspora-online-reunion', 'punnami-ghat-cleanup-drive', 'vijayawada-blood-donation-camp', 'tenali-premier-league'].forEach(
    (s) => eventNote(ravi, s)
  );
  announcementNote(ravi, 'guntur-diaspora-hub');
  announcementNote(ravi, 'vijayawada-neighbours');
  addNote(ravi, {
    actor: resolvedReport.resolvedBy,
    type: 'report_resolved',
    message: 'Your report was reviewed and action was taken. Thanks for helping keep Vijayawada Neighbours safe.',
    link: '/notifications',
    refModel: 'Report',
    refId: resolvedReport._id,
    createdAt: clampPast(resolvedAt.getTime() + MINUTE),
  });

  // Priya
  const priya = byKey.priya;
  const gdh = communityBySlug['guntur-diaspora-hub'];
  for (const m of pendingBySlug['guntur-diaspora-hub']) {
    for (const managerKey of [priya, byKey.kiran]) {
      addNote(managerKey, {
        actor: m.user,
        type: 'join_request',
        message: `${nameOf(m.user)} asked to join ${gdh.name}`,
        link: `/c/${gdh.slug}/manage`,
        refModel: 'Membership',
        refId: m._id,
        createdAt: clampPast(m.requestedAt.getTime() + MINUTE),
      });
    }
  }
  notesForAuthor(priya, { likes: 2, comments: 2 });
  const tenali = communityBySlug['tenali-townsfolk'];
  addNote(priya, {
    actor: byKey.admin._id,
    type: 'community_approved',
    message: `Your community ${tenali.name} was approved. Time to invite your neighbours!`,
    link: `/c/${tenali.slug}`,
    refModel: 'Community',
    refId: tenali._id,
    createdAt: new Date(tenali.createdAt.getTime() + 2 * HOUR),
  });
  eventNote(priya, 'tenali-premier-league');

  // Mangalagiri managers get the join requests too
  const mangalagiriManagers = approvedMembers('mangalagiri-community-circle').filter((m) => m.role !== 'member');
  for (const m of pendingBySlug['mangalagiri-community-circle']) {
    for (const mgr of mangalagiriManagers) {
      addNote(userById.get(sid(mgr.user)), {
        actor: m.user,
        type: 'join_request',
        message: `${nameOf(m.user)} asked to join ${mangalagiri.name}`,
        link: `/c/${mangalagiri.slug}/manage`,
        refModel: 'Membership',
        refId: m._id,
        createdAt: clampPast(m.requestedAt.getTime() + MINUTE),
      });
    }
  }

  // Platform admin
  const admin = byKey.admin;
  announcementNote(admin, 'guntur-diaspora-hub');
  eventNote(admin, 'vijayawada-blood-donation-camp');
  eventNote(admin, 'punnami-ghat-cleanup-drive');

  // Older notifications are read; the newest few per person stay unread
  const byRecipient = {};
  for (const n of notifications) (byRecipient[sid(n.recipient)] ||= []).push(n);
  for (const list of Object.values(byRecipient)) {
    list.sort((a, b) => b.createdAt - a.createdAt);
    const unread = Math.max(2, Math.round(list.length * 0.4));
    list.forEach((n, i) => {
      n.isRead = i >= unread;
    });
  }

  /* ---------- newcomers: members who signed up this week ---------- */
  // Fresh accounts with no older activity, so "new users this week" and "community growth"
  // on the admin dashboard reflect a platform that is still growing.
  const NEWCOMERS = [
    { name: 'Lahari Kondapalli', home: 'guntur', city: 'Hyderabad', avatar: 24, joins: ['guntur-diaspora-hub', 'vijayawada-neighbours'] },
    { name: 'Teja Vardhan', home: 'tenali', city: 'Pune', avatar: 52, joins: ['tenali-townsfolk', 'telugu-techies-of-bengaluru'] },
    { name: 'Bhavana Reddy', home: 'vijayawada', city: 'Chennai', avatar: 44, joins: ['vijayawada-neighbours', 'nunna-village-connect'] },
    { name: 'Sai Charan', home: 'nunna', city: 'Bengaluru', avatar: 60, joins: ['nunna-village-connect', 'telugu-techies-of-bengaluru'] },
    { name: 'Nikhitha Rao', home: 'guntur', city: 'Dubai', avatar: 32, joins: ['guntur-diaspora-hub', 'kakinada-coastal-collective'] },
    { name: 'Harsha Vemula', home: 'vijayawada', city: 'London', avatar: 67, joins: ['vijayawada-neighbours', 'warangal-heritage-circle'] },
  ];
  const newcomerHash = await User.hashPassword(DEMO_PASSWORD);
  NEWCOMERS.forEach((n, i) => {
    const createdAt = new Date(NOW - (i + 1) * 20 * HOUR - randInt(0, 90) * MINUTE);
    const [first, last] = n.name.split(' ');
    const user = {
      _id: oid(),
      key: `newcomer${i}`,
      name: n.name,
      email: `${first}.${last}.new${i + 1}@example.com`.toLowerCase(),
      passwordHash: newcomerHash,
      avatarUrl: `https://i.pravatar.cc/300?img=${n.avatar}`,
      coverUrl: '',
      bio: `New here! From ${HOMETOWNS[n.home].village || HOMETOWNS[n.home].city}, now in ${n.city}.`,
      hometown: HOMETOWNS[n.home],
      currentCity: n.city,
      role: 'user',
      status: 'active',
      onboarded: true,
      lastActiveAt: new Date(NOW - randInt(5, 600) * MINUTE),
      createdAt,
      demo: false,
    };
    users.push(user);
    n.joins.forEach((slug, j) => {
      const community = communityBySlug[slug];
      if (!community || community.status !== 'approved' || community.privacy !== 'public') return;
      const joinedAt = new Date(Math.min(NOW - 30 * MINUTE, createdAt.getTime() + (j + 1) * randInt(20, 180) * MINUTE));
      memberships.push({ _id: oid(), user: user._id, community: community._id, role: 'member', status: 'approved', joinedAt, requestedAt: joinedAt, createdAt: joinedAt });
    });
  });

  /* ---------- community counters ---------- */
  // postCount and commentCount count visible (non-hidden) items only, like the API keeps them.
  const visibleComments = new Map();
  for (const x of comments) if (!x.isHidden) visibleComments.set(sid(x.post), (visibleComments.get(sid(x.post)) || 0) + 1);
  for (const p of posts) p.commentCount = visibleComments.get(sid(p)) || 0;
  for (const c of communities) {
    const cid = sid(c);
    c.memberCount = memberships.filter((m) => sid(m.community) === cid && m.status === 'approved').length;
    const cPosts = posts.filter((p) => sid(p.community) === cid);
    c.postCount = cPosts.filter((p) => !p.isHidden).length;
    const times = [
      c.createdAt.getTime(),
      ...cPosts.map((p) => p.createdAt.getTime()),
      ...comments.filter((x) => sid(x.community) === cid).map((x) => x.createdAt.getTime()),
    ];
    c.lastActivityAt = new Date(Math.max(...times));
    c.updatedAt = c.updatedAt || c.lastActivityAt;
  }

  /* ---------- write everything ---------- */
  const stripUser = ({ key, demo, homeKey, ...rest }) => rest;
  await insertWithDates(Category, categoryDocs);
  await insertWithDates(User, users.map(stripUser));
  await insertWithDates(Community, communities);
  await insertWithDates(Membership, memberships);
  await insertWithDates(Post, posts);
  await insertWithDates(Comment, comments);
  await insertWithDates(Event, events);
  await insertWithDates(Report, reports);
  await insertWithDates(Notification, notifications);

  // recompute memberCount from the database as a final consistency check
  const counts = await Membership.aggregate([
    { $match: { status: 'approved' } },
    { $group: { _id: '$community', n: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((r) => [sid(r._id), r.n]));
  await Community.collection.bulkWrite(
    communities.map((c) => ({
      updateOne: { filter: { _id: c._id }, update: { $set: { memberCount: countMap.get(sid(c)) || 0 } } },
    }))
  );

  /* ---------- summary ---------- */
  const totals = {};
  for (const [name, Model] of Object.entries(ALL_MODELS)) totals[name] = await Model.countDocuments();
  console.log('\n📊 Collections');
  console.table(totals);

  const commRows = await Community.find().sort({ status: 1, memberCount: -1 }).lean();
  const eventCounts = new Map(
    (await Event.aggregate([{ $group: { _id: '$community', n: { $sum: 1 } } }])).map((r) => [sid(r._id), r.n])
  );
  const pendingCounts = new Map(
    (await Membership.aggregate([{ $match: { status: 'pending' } }, { $group: { _id: '$community', n: { $sum: 1 } } }])).map((r) => [
      sid(r._id),
      r.n,
    ])
  );
  console.log('\n🏘️  Communities');
  console.table(
    commRows.map((c) => ({
      name: c.name,
      status: c.status,
      privacy: c.privacy,
      category: c.category,
      members: c.memberCount,
      pending: pendingCounts.get(sid(c)) || 0,
      posts: c.postCount,
      events: eventCounts.get(sid(c)) || 0,
      created: c.createdAt.toISOString().slice(0, 10),
    }))
  );

  console.log('\n🔑 Demo accounts');
  console.table([
    { role: 'Platform admin', name: 'Anand Rao', email: 'admin@hometownhub.dev', password: ADMIN_PASSWORD },
    { role: 'Community admin', name: 'Priya Sharma', email: 'priya@hometownhub.dev', password: DEMO_PASSWORD },
    { role: 'Moderator', name: 'Kiran Reddy', email: 'kiran@hometownhub.dev', password: DEMO_PASSWORD },
    { role: 'Member', name: 'Ravi Kumar', email: 'ravi@hometownhub.dev', password: DEMO_PASSWORD },
  ]);
  console.log(`   All other seeded users (e.g. ${generated[0].email}) use the password ${DEMO_PASSWORD}\n`);
  console.log('✅ Seed complete.\n');
}

seed()
  .catch((err) => {
    console.error('\n✖ Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await disconnectDB();
  });
