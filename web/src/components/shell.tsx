import { getSeriesList } from '@/lib/api';
import { getViewer } from '@/lib/viewer';
import { headers } from 'next/headers';
import Link from 'next/link';
import { NavLink } from './nav-link';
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
          <Link className="btn" href="/join">Create free account</Link>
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
        <span>Free to read: 3 posts a week. A free account unlocks the full desk.</span>
      </div>
    </div>
  );
}

export async function SiteHeader() {
  const [series, viewer] = await Promise.all([getSeriesList(), getViewer()]);
  const first = series?.[0];
  const email = viewer.writer ?? viewer.reader;
  return (
    <header className="hdr">
      <div className="wrap">
        <Link className="logo" href="/">The Tape</Link>
        <nav className="nav">
          <NavLink href={first ? `/series/${first.slug}` : '/posts'} match={['/series/']}>Series</NavLink>
          <NavLink href="/posts" match={['/posts', '/topics/']}>Topics</NavLink>
          <NavLink href="/about">About</NavLink>
          {viewer.writer ? <NavLink href="/editor" match={['/editor', '/editor/']}>Editor</NavLink> : null}
          {email ? (
            <>
              <span className="meta">{email}{viewer.writer ? ' · Writer' : ''}</span>
              <SignOutButton />
            </>
          ) : (
            <NavLink href="/sign-in">Sign in</NavLink>
          )}
          {email ? null : <Link className="btn" href="/join">Create free account</Link>}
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
