import { Listing } from '@/components/listing';
import { Suspense } from 'react';

export default function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <TopicPage params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function TopicPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string }> }) {
  const [{ slug }, { q }] = await Promise.all([params, searchParams]);
  return <Listing mode="topic" slug={slug} q={q} />;
}
