import { errorText } from './format';

export async function postJson(path: string, payload: unknown): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; error: string }> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, error: 'The desk API is not running.' };
  }
  const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
  if (!res.ok) return { ok: false, error: errorText(body, 'Could not save that.') };
  return { ok: true, body: (body ?? {}) as Record<string, unknown> };
}
