import { clearSession, setSession } from '@/lib/session';
import { json, nestPost } from '@/lib/upstream';

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const { status, body } = await nestPost('/api/editor/login', payload);
  if (status !== 201 && status !== 200) return json(body, status);
  if (typeof body.token !== 'string') return json({ message: 'Sign in failed.' }, 502);
  const response = json({ email: body.email });
  setSession(response, 'tape_writer', body.token);
  return response;
}

export function DELETE() {
  const response = json({ ok: true });
  clearSession(response, 'tape_writer');
  return response;
}
