'use client';

import { useRouter } from 'next/navigation';

export function SignOutButton({ path, redirectTo }: { path: '/auth/reader' | '/auth/writer'; redirectTo?: string }) {
  const router = useRouter();
  return (
    <button
      className="linkish"
      type="button"
      onClick={async () => {
        await fetch(path, { method: 'DELETE' });
        if (redirectTo) router.push(redirectTo);
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
