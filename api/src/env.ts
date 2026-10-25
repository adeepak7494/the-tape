import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function loadEnv(): void {
  const path = resolve(process.cwd(), '.env');
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const i = trimmed.indexOf('=');
    if (i < 0) continue;
    const key = trimmed.slice(0, i).trim();
    let value = trimmed.slice(i + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function contentDir(): string {
  if (process.env.CONTENT_DIR) return resolve(process.cwd(), process.env.CONTENT_DIR);
  const candidates = [resolve(process.cwd(), 'content'), resolve(process.cwd(), '../content')];
  return candidates.find((dir) => existsSync(dir)) ?? candidates[1];
}

export function assertRuntimeSecrets(): void {
  const secret = process.env.JWT_SECRET ?? '';
  const password = process.env.EDITOR_PASSWORD ?? '';
  const email = process.env.EDITOR_EMAIL ?? '';
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!secret) throw new Error('JWT_SECRET is not set');
  if (!email || !password) throw new Error('EDITOR_EMAIL and EDITOR_PASSWORD are required');
  if (process.env.NODE_ENV === 'production') {
    if (secret.length < 16 || secret.includes('dev-only') || password === 'changeme123') {
      throw new Error('Refusing to start in production with the example secrets');
    }
  }
}
