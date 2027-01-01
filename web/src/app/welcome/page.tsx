import { AccountForm } from '@/components/account-form';
import type { Metadata } from 'next';
import { Suspense } from 'react';

// The token is in the address, so keep it out of referrer headers.
export const metadata: Metadata = { title: 'Create your account', referrer: 'no-referrer' };

export default function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <Form searchParams={searchParams} />
    </Suspense>
  );
}

async function Form({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <AccountForm kind="welcome" token={token} />;
}
