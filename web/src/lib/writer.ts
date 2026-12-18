import { apiOrigin } from './api';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export async function writerToken(nextPath: string): Promise<string> {
  const token = (await cookies()).get('tape_writer')?.value;
  const next = `/editor/login?next=${encodeURIComponent(nextPath)}`;
  if (!token) redirect(next);
  const res = await fetch(`${apiOrigin()}/api/editor/me`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) redirect(next);
  return token;
}
