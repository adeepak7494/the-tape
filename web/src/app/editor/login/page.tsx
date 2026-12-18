import { PasswordForm } from '@/components/password-form';
import type { Metadata } from 'next';
import { Suspense } from 'react';

export const metadata: Metadata = { title: 'Editor sign in' };

export default function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <WriterLogin searchParams={searchParams} />
    </Suspense>
  );
}

async function WriterLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <PasswordForm
      action="/auth/writer"
      nextPath={next ?? '/editor'}
      title="Editor"
      dek="Sign in to draft, schedule, and publish."
      button="Sign in"
    />
  );
}
