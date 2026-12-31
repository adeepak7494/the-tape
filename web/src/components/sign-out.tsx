'use client';

import { useRouter } from 'next/navigation';

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      className="linkish"
      type="button"
      onClick={async () => {
        // End both sessions, so "signed out" means signed out.
        await Promise.all(['/auth/writer', '/auth/reader'].map((path) => fetch(path, { method: 'DELETE' })));
        router.push('/');
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
