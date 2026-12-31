'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** A header link that marks itself when the current page is in its section. */
export function NavLink({ href, match, children }: { href: string; match?: string[]; children: React.ReactNode }) {
  const path = usePathname();
  const active = (match ?? [href]).some((prefix) => path === prefix || (prefix.endsWith('/') && path.startsWith(prefix)));
  return (
    <Link href={href} aria-current={active ? 'page' : undefined}>
      {children}
    </Link>
  );
}
