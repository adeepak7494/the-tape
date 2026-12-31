import { DeskList, NewPostButton } from '@/editor/desk-list';
import { getEditorPosts } from '@/lib/api';
import { writerToken } from '@/lib/writer';
import type { Metadata } from 'next';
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
          <NewPostButton />
        </div>
        <DeskList posts={posts} />
      </section>
    </main>
  );
}
