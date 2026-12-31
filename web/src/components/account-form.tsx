'use client';

import { postJson } from '@/lib/http';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';

const KINDS = {
  welcome: { title: 'Choose a password', dek: 'This starts your free 30-day trial.', button: 'Start trial', action: '/auth/password' },
  reset: { title: 'New password', dek: 'Choose a new password for your account.', button: 'Save password', action: '/auth/password' },
  forgot: { title: 'Forgot password', dek: 'We will email you a link to choose a new one.', button: 'Send link', action: '/auth/forgot' },
  confirm: { title: 'Confirm your email', dek: 'One click and you are on the list.', button: 'Confirm', action: '/auth/confirm' },
} as const;

export function AccountForm({ kind, token = '' }: { kind: keyof typeof KINDS; token?: string }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const { title, dek, button, action } = KINDS[kind];
  const needsPassword = kind === 'welcome' || kind === 'reset';
  const broken = kind !== 'forgot' && !token;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const payload = kind === 'forgot' ? { email: data.get('email') } : needsPassword ? { token, password: data.get('password') } : { token };
    const result = await postJson(action, payload);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (needsPassword) {
      router.push('/');
      router.refresh();
      return;
    }
    setDone(kind === 'forgot' ? 'If that address has an account, a link is on its way.' : 'Confirmed. You are on the list.');
  }

  return (
    <main>
      <section className="wrap" style={{ maxWidth: 480, padding: '48px 0 80px' }}>
        <h1 style={{ fontSize: 40, marginBottom: 8 }}>{title}</h1>
        {broken ? <p className="err">This link is not valid any more.</p> : done ? <p role="status">{done}</p> : (
          <>
            <p className="dek">{dek}</p>
            <form onSubmit={onSubmit} style={{ marginTop: 24 }}>
              {kind === 'forgot' ? (
                <>
                  <label htmlFor="account-email">Email address</label>
                  <input id="account-email" name="email" type="email" required autoComplete="username" />
                </>
              ) : null}
              {needsPassword ? (
                <>
                  <label htmlFor="account-password">Password</label>
                  <input id="account-password" name="password" type="password" minLength={8} required autoComplete="new-password" placeholder="At least 8 characters" />
                </>
              ) : null}
              {error ? <p className="err" role="alert" style={{ marginTop: 16 }}>{error}</p> : null}
              <button className="btn" type="submit" disabled={busy} style={{ marginTop: 16, height: 48, padding: '0 22px' }}>{button}</button>
            </form>
          </>
        )}
        {kind === 'forgot' ? <p className="meta" style={{ marginTop: 20 }}><Link href="/sign-in">Back to sign in</Link></p> : null}
      </section>
    </main>
  );
}
