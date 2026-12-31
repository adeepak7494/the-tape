import { PasswordForm } from '@/components/password-form';
import { emailEnabled } from '@/lib/viewer';
import type { Metadata } from 'next';
import { Suspense } from 'react';

export const metadata: Metadata = { title: 'Sign in' };

export default function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, email] = await Promise.all([searchParams, emailEnabled()]);
  return (
    <PasswordForm
      action="/auth/reader"
      nextPath={next ?? '/'}
      title="Sign in"
      dek="Subscribers pick up where the preview ends."
      button="Sign in"
      forgotHref={email ? '/forgot-password' : undefined}
    />
  );
}
