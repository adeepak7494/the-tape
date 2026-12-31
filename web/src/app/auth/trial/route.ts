import { setSession } from '@/lib/session';
import { json, nestPost } from '@/lib/upstream';

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const { status, body } = await nestPost('/api/trial', payload);
  if ((status === 200 || status === 201) && body.pending === true) return json({ pending: true });
  if ((status !== 200 && status !== 201) || typeof body.token !== 'string') return json(body, status === 200 || status === 201 ? 502 : status);
  const response = json({ email: body.email, entitled: body.entitled });
  setSession(response, 'tape_reader', body.token);
  return response;
}
