import { setSession } from '@/lib/session';
import { json, nestPost } from '@/lib/upstream';

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const { status, body } = await nestPost('/api/password', payload);
  if (status !== 200 && status !== 201) return json(body, status);
  if (typeof body.token !== 'string') return json({ message: 'Sign in failed.' }, 502);
  const response = json({ email: body.email, entitled: body.entitled });
  setSession(response, 'tape_reader', body.token);
  return response;
}
