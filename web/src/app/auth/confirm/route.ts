import { json, nestPost } from '@/lib/upstream';

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const { status, body } = await nestPost('/api/subscribe/confirm', payload);
  return json(body, status);
}
