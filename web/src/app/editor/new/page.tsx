import { EditorForm } from '@/editor/editor-form';
import { getAuthors, getCharts, getSeriesList, getTags } from '@/lib/api';
import { writerToken } from '@/lib/writer';
import type { Metadata } from 'next';
import { Suspense } from 'react';

export const metadata: Metadata = { title: 'New post' };

export default function Page() {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <NewPost />
    </Suspense>
  );
}

async function NewPost() {
  const token = await writerToken('/editor/new');
  const [series, authors, tags, charts] = await Promise.all([getSeriesList(), getAuthors(), getTags(), getCharts(token)]);
  return <EditorForm post={null} series={series ?? []} authors={authors ?? []} tags={tags ?? []} charts={charts ?? []} />;
}
