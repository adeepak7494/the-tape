import { MarkdownBody } from '@/components/markdown-body';
import { SignupForm } from '@/components/signup-form';
import { getPost } from '@/lib/api';
import { emailEnabled } from '@/lib/viewer';
import { formatDate, mediaSrc, readingLabel } from '@/lib/format';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: 'Not found' };
  return {
    title: post.title,
    description: post.seoDescription || post.dek,
  };
}

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const jar = await cookies();
  const writer = jar.get('tape_writer')?.value;
  const reader = jar.get('tape_reader')?.value;
  let [post, emailLink] = await Promise.all([getPost(slug, writer ?? reader), emailEnabled()]);
  // An expired writer session must not hide what the reader session unlocks.
  if (post?.locked && writer && reader) post = await getPost(slug, reader);
  if (!post) notFound();
  const hero = mediaSrc(post.heroImage);

  return (
    <main>
      <article className="art" style={{ paddingTop: 48 }}>
        <Link className="kicker" href={`/series/${post.series.slug}`} style={{ fontSize: 13 }}>{post.series.name}</Link>
        <h1>{post.title}</h1>
        <p className="dek">{post.dek}</p>
        <div className="byline">
          <b>{post.author.name}</b>
          <span>{formatDate(post.publishedAt)}</span>
          <span>{readingLabel(post.readingMinutes)}</span>
          {post.locked ? <span className="pill">Free preview</span> : post.access === 'paid' ? <span className="pill">Subscriber</span> : null}
        </div>
        {hero ? (
          <figure style={{ margin: '28px 0 0' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={hero} alt={post.heroAlt || ''} style={{ width: '100%', height: 'auto' }} />
          </figure>
        ) : null}
        <div style={{ paddingTop: 32 }}>
          <MarkdownBody markdown={post.previewMd} charts={post.charts} fade={post.locked} />
        </div>
        {post.paidMd ? <MarkdownBody markdown={post.paidMd} charts={post.charts} /> : null}
        {post.locked ? (
          <div className="paywall" style={{ marginTop: 8 }}>
            <div className="kicker">Subscriber story</div>
            <h2>Keep reading with a free account</h2>
            <p>The rest of this post is for subscribers. Creating an account is free.</p>
            <SignupForm mode="trial" source={`article:${post.slug}`} id="art-email" button="Create free account" emailLink={emailLink} />
            <div className="alt">Already a subscriber? <Link href={`/sign-in?next=/posts/${post.slug}`}>Sign in</Link></div>
          </div>
        ) : null}
        {post.tags.length > 0 ? (
          <div className="chips" style={{ marginTop: 28 }}>
            {post.tags.map((tag) => (
              <Link key={tag.slug} href={`/topics/${tag.slug}`}>{tag.label}</Link>
            ))}
          </div>
        ) : null}
      </article>
      {post.related.length > 0 ? (
        <section className="wrap" style={{ paddingTop: 64, paddingBottom: 64 }}>
          <div className="sechead"><h2>More from {post.series.name}</h2></div>
          <div className="more">
            {post.related.map((item) => (
              <Link key={item.slug} href={`/posts/${item.slug}`}>
                <span className="kicker">{item.series.name}</span> <span className="tag">{item.access === 'free' ? 'Free' : 'Subscribers'}</span>
                <h3>{item.title}</h3>
                <div className="meta">{item.author.name} · {readingLabel(item.readingMinutes)}</div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
