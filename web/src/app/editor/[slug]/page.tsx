import { EditorForm } from '@/editor/editor-form';
import { getAuthors, getCharts, getEditorPost, getSeriesList, getTags } from '@/lib/api';
import { writerToken } from '@/lib/writer';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

export const metadata: Metadata = { title: 'Edit post' };

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <EditPost params={params} />
    </Suspense>
  );
}

async function EditPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const token = await writerToken(`/editor/${slug}`);
  const [post, series, authors, tags, charts] = await Promise.all([
    getEditorPost(slug, token),
    getSeriesList(),
    getAuthors(),
    getTags(),
    getCharts(token),
  ]);
  if (!post) notFound();
  return <EditorForm key={post.updatedAt} post={post} series={series ?? []} authors={authors ?? []} tags={tags ?? []} charts={charts ?? []} />;
}
