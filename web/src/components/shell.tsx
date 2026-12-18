import { apiGet, apiOrigin, getSeriesList } from '@/lib/api';
import { cookies, headers } from 'next/headers';
import Link from 'next/link';
import { SignOutButton } from './sign-out';

export function HeaderFallback() {
  return (
    <header className="hdr">
      <div className="wrap">
        <Link className="logo" href="/">The Tape</Link>
        <nav className="nav">
          <Link href="/posts">Series</Link>
          <Link href="/posts">Topics</Link>
          <Link href="/about">About</Link>
          <Link className="btn" href="/#signup">Subscribe</Link>
        </nav>
      </div>
    </header>
  );
}

export async function HomeTopbar() {
  const path = (await headers()).get('x-pathname');
  if (path !== '/') return null;
  return (
    <div className="topbar">
      <div className="wrap">
        <span>Independent notes on markets and trading</span>
        <span>Free to read: 3 posts a week. Subscribers get the full desk.</span>
      </div>
    </div>
  );
}

export async function SiteHeader() {
  const [series, jar] = await Promise.all([getSeriesList(), cookies()]);
  const first = series?.[0];
  const readerToken = jar.get('tape_reader')?.value;
  const writerToken = jar.get('tape_writer')?.value;
  const me = readerToken
    ? await apiGet<{ email: string | null; entitled: boolean }>('/api/me', readerToken)
    : null;
  let writer = false;
  if (writerToken) {
    const res = await fetch(`${apiOrigin()}/api/editor/me`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${writerToken}` },
    });
    writer = res.ok;
  }
  return (
    <header className="hdr">
      <div className="wrap">
        <Link className="logo" href="/">The Tape</Link>
        <nav className="nav">
          <Link href={first ? `/series/${first.slug}` : '/posts'}>Series</Link>
          <Link href="/posts">Topics</Link>
          <Link href="/about">About</Link>
          {writer ? <Link href="/editor">Editor</Link> : null}
          {me?.email ? (
            <>
              <span className="meta">{me.email}</span>
              <SignOutButton path="/auth/reader" />
            </>
          ) : (
            <Link href="/sign-in">Sign in</Link>
          )}
          <Link className="btn" href="/#signup">Subscribe</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="foot">
      <div className="wrap">
        <span>© 2026 The Tape. Working title.</span>
        <span>Educational writing, not investment advice. Trading involves risk of loss. Past results do not predict future results.</span>
      </div>
    </footer>
  );
}
