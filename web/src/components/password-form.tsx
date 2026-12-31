'use client';

import { postJson } from '@/lib/http';
import { safePath } from '@/lib/format';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';

export function PasswordForm({
  action,
  nextPath,
  title,
  dek,
  button,
  forgotHref,
}: {
  action: '/auth/reader' | '/auth/writer';
  nextPath: string;
  title: string;
  dek: string;
  button: string;
  forgotHref?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState('');
  const next = safePath(nextPath, action === '/auth/writer' ? '/editor' : '/');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const result = await postJson(action, { email: data.get('email'), password: data.get('password') });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <main>
      <section className="wrap" style={{ maxWidth: 480, padding: '48px 0 80px' }}>
        <h1 style={{ fontSize: 40, marginBottom: 8 }}>{title}</h1>
        <p className="dek">{dek}</p>
        <form onSubmit={onSubmit} style={{ marginTop: 24 }}>
          <label htmlFor="sign-email">Email address</label>
          <input id="sign-email" name="email" type="email" required autoComplete="username" />
          <label htmlFor="sign-password" style={{ marginTop: 14 }}>Password</label>
          <input id="sign-password" name="password" type="password" required minLength={1} autoComplete="current-password" />
          {error ? <p className="err" style={{ marginTop: 16 }}>{error}</p> : null}
          <button className="btn" type="submit" style={{ marginTop: 16, height: 48, padding: '0 22px' }}>{button}</button>
        </form>
        {forgotHref ? <p className="meta" style={{ marginTop: 16 }}><Link href={forgotHref}>Forgot password?</Link></p> : null}
      </section>
    </main>
  );
}
