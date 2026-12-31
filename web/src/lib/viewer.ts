import { apiGet } from './api';
import { cookies } from 'next/headers';

/** Who is signed in, checked against the API. A visitor can hold both sessions. */
export async function getViewer(): Promise<{ writer: string | null; reader: string | null }> {
  const jar = await cookies();
  const writerToken = jar.get('tape_writer')?.value;
  const readerToken = jar.get('tape_reader')?.value;
  const [writer, reader] = await Promise.all([
    writerToken ? apiGet<{ email: string }>('/api/editor/me', writerToken).catch(() => null) : null,
    readerToken ? apiGet<{ email: string | null }>('/api/me', readerToken).catch(() => null) : null,
  ]);
  return { writer: writer?.email ?? null, reader: reader?.email ?? null };
}

/** Whether the API can send account email. Treated as off if it can't be asked. */
export async function emailEnabled(): Promise<boolean> {
  const config = await apiGet<{ email: boolean }>('/api/config').catch(() => null);
  return config?.email === true;
}
