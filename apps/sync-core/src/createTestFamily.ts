import { type Hono } from 'hono';

export async function createTestFamily(app: Hono): Promise<{ familyId: string; ownerToken: string }> {
  const res = await app.request('/families', { method: 'POST' });
  return (await res.json()) as { familyId: string; ownerToken: string };
}
