import { describe, it, expect } from 'vitest';
import { api, setupDB, createUser } from './helpers.js';

setupDB();

describe('health & core middleware', () => {
  it('reports ok with a connected database', async () => {
    const res = await api().get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.db).toBe('connected');
  });

  it('returns a JSON 404 envelope for unknown API routes', async () => {
    const res = await api().get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Route not found/);
  });

  it('creates users through the helper', async () => {
    const { user, token } = await createUser();
    expect(user._id).toBeDefined();
    expect(token).toBeTypeOf('string');
  });
});
