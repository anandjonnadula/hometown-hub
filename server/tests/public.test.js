import { describe, it, expect, beforeAll } from 'vitest';
import { setupDB, api, createUser, createCommunity } from './helpers.js';
import { Category, Post, Event } from '../src/models/index.js';

setupDB();

describe('GET /categories', () => {
  beforeAll(async () => {
    await Category.create([
      { name: 'village', slug: 'village', type: 'community' },
      { name: 'Town', slug: 'town', type: 'community', icon: 'building' },
      { name: 'Archived', slug: 'archived', type: 'community', isActive: false },
      { name: 'Events', slug: 'events', type: 'post' },
      { name: 'Agriculture', slug: 'agriculture', type: 'post' },
    ]);
  });

  it('returns active categories sorted by name without login', async () => {
    const res = await api().get('/api/v1/categories');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.map((c) => c.name)).toEqual(['Agriculture', 'Events', 'Town', 'village']);
    const town = res.body.data.find((c) => c.slug === 'town');
    expect(town).toMatchObject({ name: 'Town', type: 'community', icon: 'building', description: '', isActive: true });
    expect(town._id).toBeDefined();
    expect(town.__v).toBeUndefined();
  });

  it('filters by type and validates it', async () => {
    const res = await api().get('/api/v1/categories?type=community');
    expect(res.body.data.map((c) => c.slug)).toEqual(['town', 'village']);
    const empty = await api().get('/api/v1/categories?type=');
    expect(empty.status).toBe(200);
    expect(empty.body.data).toHaveLength(4);
    expect((await api().get('/api/v1/categories?type=people')).status).toBe(400);
  });
});

describe('GET /stats/public', () => {
  it('returns zeros on an empty platform', async () => {
    const res = await api().get('/api/v1/stats/public');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ users: 0, communities: 0, posts: 0, events: 0, cities: 0 });
  });

  it('counts only public-facing data', async () => {
    const { user } = await createUser();
    await createUser();
    const a = await createCommunity(user, { location: { city: 'Guntur', state: 'Andhra Pradesh' } });
    await createCommunity(user, { location: { city: ' guntur ', state: 'Andhra Pradesh' } });
    await createCommunity(user, { location: { city: 'Madurai', state: 'Tamil Nadu' } });
    await createCommunity(user, { location: { city: 'Pune', state: 'Maharashtra' }, status: 'pending' });
    await createCommunity(user, { location: { city: 'Kochi', state: 'Kerala' }, status: 'rejected' });

    await Post.create({ community: a._id, author: user._id, content: 'visible' });
    await Post.create({ community: a._id, author: user._id, content: 'visible too' });
    await Post.create({ community: a._id, author: user._id, content: 'hidden', isHidden: true });

    const start = new Date(Date.now() + 86_400_000);
    await Event.create({ community: a._id, createdBy: user._id, title: 'Fair', startDateTime: start });
    await Event.create({ community: a._id, createdBy: user._id, title: 'Old fair', startDateTime: start, status: 'completed' });
    await Event.create({ community: a._id, createdBy: user._id, title: 'Called off', startDateTime: start, status: 'cancelled' });

    const res = await api().get('/api/v1/stats/public');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ users: 2, communities: 3, posts: 2, events: 2, cities: 2 });
  });
});
