import { apiOrigin } from './api';
import { NextResponse } from 'next/server';

export async function nestPost(path: string, payload: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  try {
    const res = await fetch(`${apiOrigin()}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    const body = (await res.json().catch(() => ({ message: 'The desk could not answer.' }))) as Record<string, unknown>;
    return { status: res.status, body };
  } catch {
    return { status: 502, body: { message: 'The desk API is not running.' } };
  }
}

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
