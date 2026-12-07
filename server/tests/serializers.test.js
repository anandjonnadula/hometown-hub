import { describe, it, expect, beforeAll } from 'vitest';
import { setupDB, createUser, createCommunity, addMember } from './helpers.js';
import { Community } from '../src/models/index.js';
import { withMyMembership, creatorId, toEventDTO } from '../src/services/serializers.js';

setupDB();

describe('serializers', () => {
  let owner;
  let member;
  let community;

  beforeAll(async () => {
    owner = await createUser({ name: 'Founder Fatima' });
    member = await createUser({ name: 'Member Manoj' });
    community = await createCommunity(owner.user, { name: 'Founders Town' });
    await addMember(community, member.user);
  });

  describe('withMyMembership', () => {
    it('always includes createdBy as the founding admin id string', async () => {
      const lean = await Community.findById(community._id).lean();
      const [forMember] = await withMyMembership([lean], member.user._id);
      expect(forMember.createdBy).toBe(String(owner.user._id));
      expect(forMember.myMembership).toEqual({ role: 'member', status: 'approved' });

      const [forGuest] = await withMyMembership([lean], null);
      expect(forGuest.createdBy).toBe(String(owner.user._id));
      expect(forGuest.myMembership).toBeNull();

      const populated = await Community.findById(community._id).populate('createdBy', 'name');
      const [fromDoc] = await withMyMembership([populated], owner.user._id);
      expect(fromDoc.createdBy).toBe(String(owner.user._id));
      expect(fromDoc.myMembership).toEqual({ role: 'admin', status: 'approved' });
    });

    it('creatorId handles raw ids, populated users and missing values', () => {
      expect(creatorId({ createdBy: owner.user._id })).toBe(String(owner.user._id));
      expect(creatorId({ createdBy: { _id: owner.user._id, name: 'x' } })).toBe(String(owner.user._id));
      expect(creatorId({})).toBeNull();
      expect(creatorId(null)).toBeNull();
    });
  });

  describe('toEventDTO', () => {
    it('reports an ended event that is still marked upcoming as completed', () => {
      const base = { _id: 'e1', title: 'x', attendees: [], capacity: 0 };
      const ended = toEventDTO({ ...base, status: 'upcoming', startDateTime: new Date(Date.now() - 7200000) });
      expect(ended.status).toBe('completed');
      expect(ended.isPast).toBe(true);
      const cancelled = toEventDTO({ ...base, status: 'cancelled', startDateTime: new Date(Date.now() - 7200000) });
      expect(cancelled.status).toBe('cancelled');
      const future = toEventDTO({ ...base, status: 'upcoming', startDateTime: new Date(Date.now() + 7200000) });
      expect(future.status).toBe('upcoming');
    });
  });
});
