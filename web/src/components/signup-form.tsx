'use client';

import { errorText } from '@/lib/format';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';

export function SignupForm({
  mode,
  source,
  id,
  button,
  layout = 'stack',
  emailLink = false,
}: {
  mode: 'newsletter' | 'trial';
  source: string;
  id: string;
  button: string;
  layout?: 'row' | 'stack';
  /** Trial only: the password is chosen from an emailed link. */
  emailLink?: boolean;
}) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const path = mode === 'trial' ? '/auth/trial' : '/auth/subscribe';
    const email = data.get('email');
    const payload = mode === 'trial' ? { email, password: data.get('password'), source } : { email, source };
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => null)) as { message?: string | string[]; pending?: boolean } | null;
    if (!res.ok) {
      setError(errorText(body, 'Could not save that.'));
      return;
    }
    setPending(Boolean(body?.pending));
    setDone(true);
    if (mode === 'trial' && !body?.pending) router.refresh();
  }

  return (
    <div className={done ? 'done' : undefined}>
      <form onSubmit={onSubmit}>
        <label htmlFor={id}>Email address</label>
        <div className={layout === 'row' ? 'row' : undefined}>
          <input id={id} type="email" name="email" placeholder="you@example.com" required />
          {layout === 'row' ? <button className="btn" type="submit">{button}</button> : null}
        </div>
        {mode === 'trial' && !emailLink ? (
          <>
            <label htmlFor={`${id}-password`}>Password</label>
            <input id={`${id}-password`} type="password" name="password" minLength={8} required placeholder="At least 8 characters" />
          </>
        ) : null}
        {layout === 'stack' ? <button className="btn" type="submit">{button}</button> : null}
        {error ? <p className="small" style={{ color: '#B3261E' }}>{error}</p> : null}
        {mode === 'newsletter' && layout === 'row' ? <div className="small">No spam.</div> : null}
      </form>
      <div className="ok" role="status">
        {pending
          ? mode === 'trial' ? 'Check your inbox. The link there finishes your account.' : 'Check your inbox to confirm.'
          : mode === 'trial' ? 'Account created. You can now read subscriber posts.' : 'You are on the email list. This is not an account.'}
      </div>
    </div>
  );
}
