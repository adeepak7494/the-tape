import { SignupForm } from '@/components/signup-form';
import { emailEnabled, getViewer } from '@/lib/viewer';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

export const metadata: Metadata = { title: 'Create a free account' };

export default function Page() {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <Join />
    </Suspense>
  );
}

async function Join() {
  const [emailLink, viewer] = await Promise.all([emailEnabled(), getViewer()]);
  const email = viewer.writer ?? viewer.reader;
  return (
    <main className="wrap" style={{ maxWidth: 520, paddingTop: 48, paddingBottom: 64 }}>
      <div className="paywall">
        <h2>Create a free account</h2>
        <p>An account lets you read subscriber posts on any device.</p>
        {email ? (
          <p>You are already signed in as {email}.</p>
        ) : (
          <>
            <SignupForm mode="trial" source="join" id="join-email" button="Create free account" emailLink={emailLink} />
            <div className="alt">Already have one? <Link href="/sign-in">Sign in</Link></div>
          </>
        )}
      </div>
      <p className="meta" style={{ marginTop: 20, textAlign: 'center' }}>
        Only want the Sunday email? <Link href="/#signup" style={{ textDecoration: 'underline' }}>Join the email list</Link>. It doesn’t create an account.
      </p>
    </main>
  );
}
