import { clearSession, setSession } from '@/lib/session';
import { json, nestPost } from '@/lib/upstream';

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const { status, body } = await nestPost('/api/login', payload);
  if ((status !== 200 && status !== 201) || typeof body.token !== 'string') return json(body, status === 200 || status === 201 ? 502 : status);
  const response = json({ email: body.email, entitled: body.entitled });
  setSession(response, 'tape_reader', body.token);
  return response;
}

export function DELETE() {
  const response = json({ ok: true });
  clearSession(response, 'tape_reader');
  return response;
}
