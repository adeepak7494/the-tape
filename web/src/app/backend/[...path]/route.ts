import { apiOrigin } from '@/lib/api';
import { json } from '@/lib/upstream';
import { cookies } from 'next/headers';

async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const target = path.join('/');
  const jar = await cookies();
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  if (path[0] === 'editor') {
    const token = jar.get('tape_writer')?.value;
    if (!token) return json({ message: 'Sign in as the writer.' }, 401);
    headers.set('authorization', `Bearer ${token}`);
  } else {
    const token = jar.get('tape_reader')?.value;
    if (token) headers.set('authorization', `Bearer ${token}`);
  }
  const url = new URL(request.url);
  let upstream: Response;
  try {
    upstream = await fetch(`${apiOrigin()}/api/${target}${url.search}`, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
    });
  } catch {
    return json({ message: 'The desk API is not running.' }, 502);
  }
  const out = new Headers();
  const type = upstream.headers.get('content-type');
  if (type) out.set('content-type', type);
  const disposition = upstream.headers.get('content-disposition');
  if (disposition) out.set('content-disposition', disposition);
  out.set('cache-control', 'private, no-store');
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export const GET = forward;
export const POST = forward;
