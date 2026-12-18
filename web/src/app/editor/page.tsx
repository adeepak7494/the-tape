import { SignOutButton } from '@/components/sign-out';
import { getEditorPosts } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { writerToken } from '@/lib/writer';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

export const metadata: Metadata = { title: 'Editor' };

export default function Page() {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <Desk />
    </Suspense>
  );
}

async function Desk() {
  const token = await writerToken('/editor');
  const posts = (await getEditorPosts(token)) ?? [];
  return (
    <main>
      <section className="wrap" style={{ paddingTop: 40, paddingBottom: 64 }}>
        <div className="sechead">
          <h1 style={{ fontSize: 40 }}>Desk</h1>
          <div>
            <Link className="btn" href="/editor/new" style={{ padding: '12px 16px' }}>New post</Link>
            <SignOutButton path="/auth/writer" redirectTo="/editor/login" />
          </div>
        </div>
        <div className="editor-list">
          {posts.length === 0 ? <p className="dek">No posts yet.</p> : posts.map((post) => (
            <Link key={post.slug} href={`/editor/${post.slug}`}>
              <div className="meta">{post.seriesName} · {post.status} · {post.access === 'free' ? 'Free' : 'Subscribers'}</div>
              <h2>{post.title}</h2>
              <div className="meta">{post.publishedAt ? formatDate(post.publishedAt) : 'No publish time'} · updated {formatDate(post.updatedAt)}</div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
