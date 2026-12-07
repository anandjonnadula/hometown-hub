import crypto from 'node:crypto';
import { beforeAll, afterAll, inject } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import * as models from '../src/models/index.js';
import { createApp } from '../src/app.js';
import { signToken } from '../src/utils/token.js';

const { User, Community, Membership } = models;

export const app = createApp();
export const api = () => request(app);

/**
 * Call once at the top of every test file. Each file gets its own fresh database.
 */
export function setupDB() {
  const dbName = `hh-test-${crypto.randomBytes(6).toString('hex')}`;
  beforeAll(async () => {
    await mongoose.connect(inject('mongoUri'), { dbName });
    await Promise.all(
      Object.values(models)
        .filter((m) => m?.prototype instanceof mongoose.Model)
        .map((m) => m.init())
    );
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

let counter = 0;

/**
 * Creates a user directly in the DB. Returns { user, token, auth } where
 * auth is the Authorization header object to pass to .set(auth).
 */
export async function createUser(overrides = {}) {
  counter += 1;
  const password = overrides.password || 'Password123!';
  const user = await User.create({
    name: overrides.name || `Test User ${counter}`,
    email: overrides.email || `user${counter}-${crypto.randomBytes(3).toString('hex')}@test.dev`,
    passwordHash: await User.hashPassword(password),
    role: overrides.role || 'user',
    status: overrides.status || 'active',
    hometown: overrides.hometown || { city: 'Guntur', state: 'Andhra Pradesh', country: 'India' },
    onboarded: overrides.onboarded ?? true,
  });
  const token = signToken(user);
  return { user, token, password, auth: { Authorization: `Bearer ${token}` } };
}

export const createAdmin = (overrides = {}) => createUser({ ...overrides, role: 'platform_admin' });

/**
 * Creates a community (approved by default) and makes `owner` its approved admin.
 */
export async function createCommunity(owner, overrides = {}) {
  counter += 1;
  const name = overrides.name || `Test Community ${counter}`;
  const community = await Community.create({
    name,
    slug: overrides.slug || `test-community-${counter}-${crypto.randomBytes(3).toString('hex')}`,
    description: overrides.description || 'A place for testing',
    location: overrides.location || { city: 'Guntur', state: 'Andhra Pradesh', country: 'India' },
    category: overrides.category || 'Town',
    privacy: overrides.privacy || 'public',
    status: overrides.status || 'approved',
    rules: overrides.rules || ['Be kind'],
    createdBy: owner._id,
    memberCount: 1,
  });
  await Membership.create({ user: owner._id, community: community._id, role: 'admin', status: 'approved', joinedAt: new Date() });
  return community;
}

/** Adds a user to a community with the given role/status. */
export async function addMember(community, user, { role = 'member', status = 'approved' } = {}) {
  const m = await Membership.create({
    user: user._id,
    community: community._id,
    role,
    status,
    joinedAt: status === 'approved' ? new Date() : undefined,
  });
  if (status === 'approved') await Community.updateOne({ _id: community._id }, { $inc: { memberCount: 1 } });
  return m;
}
