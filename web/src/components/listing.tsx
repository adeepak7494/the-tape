import { getPosts, getSeries, getSeriesList, getTag, getTags } from '@/lib/api';
import { formatDate, readingLabel, mediaSrc } from '@/lib/format';
import type { PostCard } from '@/lib/types';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SignupForm } from './signup-form';
import { Thumb } from './thumb';

export async function Listing({
  mode,
  slug,
  q,
}: {
  mode: 'archive' | 'series' | 'topic';
  slug?: string;
  q?: string;
}) {
  const [seriesList, tags] = await Promise.all([getSeriesList(), getTags()]);
  const series = mode === 'series' && slug ? await getSeries(slug) : null;
  const tag = mode === 'topic' && slug ? await getTag(slug) : null;
  if (mode === 'series' && !series) notFound();
  if (mode === 'topic' && !tag) notFound();
  const params = new URLSearchParams();
  if (mode === 'series' && slug) params.set('series', slug);
  if (mode === 'topic' && slug) params.set('tag', slug);
  if (q) params.set('q', q);
  const posts = (await getPosts(params.size ? `?${params}` : '')) ?? [];
  const title = series?.name ?? tag?.label ?? 'All posts';
  const dek = series?.blurb ?? (tag ? `Posts tagged ${tag.label}.` : 'Every published note, newest first.');
  const action = mode === 'series' ? `/series/${slug}` : mode === 'topic' ? `/topics/${slug}` : '/posts';

  return (
    <main>
      <section className="shero">
        <div className="wrap">
          <div className="kicker" style={{ fontSize: 13 }}>{series ? 'Series' : tag ? 'Topic' : 'Archive'}</div>
          <h1>{title}</h1>
          <p className="dek">{series ? `${dek} ${series.cadence}.` : dek}</p>
          {series ? <a className="btn" href="#follow" style={{ padding: '13px 22px' }}>Follow this series by email</a> : null}
        </div>
      </section>
      <section className="wrap" style={{ paddingTop: 40 }}>
        <form role="search" action={action} method="get">
          <label htmlFor="site-search">Search posts</label>
          <div className="row">
            <input id="site-search" type="search" name="q" defaultValue={q ?? ''} placeholder="Try a topic, a ticker or a term" style={{ height: 50 }} />
            <button className="btn" type="submit" style={{ height: 50, background: '#16140F', fontSize: 16 }}>Search</button>
          </div>
        </form>
        <div className="chips" style={{ marginTop: 18 }}>
          {(tags ?? []).map((item) => (
            <Link key={item.slug} href={`/topics/${item.slug}`}>{item.label}</Link>
          ))}
        </div>
      </section>
      <section className="wrap" style={{ paddingBottom: 64 }}>
        <div className="two">
          <div className="main">
            {posts.length === 0 ? <p className="dek" style={{ paddingTop: 24 }}>No posts yet.</p> : posts.map((post) => <PostRow key={post.slug} post={post} />)}
          </div>
          <aside className="aside">
            <div className="box" id="follow">
              <h2>{series ? 'Never miss a post' : 'One email on Sunday evening'}</h2>
              <p>{series ? `New ${series.name} posts, straight to your inbox.` : 'The week’s posts, the trade journal entry, and one chart worth studying.'}</p>
              <SignupForm mode="newsletter" source={series ? `series:${series.slug}` : 'archive'} id="side-email" button="Get emails" />
              <p className="meta" style={{ marginTop: 10 }}>Email list only. <Link href="/join" style={{ textDecoration: 'underline' }}>Create a free account</Link> to read subscriber posts.</p>
            </div>
            <div style={{ marginTop: 32 }}>
              <div className="sechead" style={{ fontFamily: 'var(--font-newsreader), Georgia, serif', fontSize: 22, fontWeight: 600 }}>Other series</div>
              <div className="others">
                {(seriesList ?? []).filter((item) => item.slug !== series?.slug).map((item) => (
                  <Link key={item.slug} href={`/series/${item.slug}`}><b>{item.name}</b><span className="meta">{item.cadence}</span></Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}

function PostRow({ post }: { post: PostCard }) {
  return (
    <Link className="post" href={`/posts/${post.slug}`}>
      <div className="tx">
        <div><span className="kicker">{post.series.name}</span> <span className="tag">{post.access === 'free' ? 'Free' : 'Subscribers'}</span></div>
        <h2>{post.title}</h2>
        <p>{post.dek}</p>
        <div className="meta">{post.author.name} · {formatDate(post.publishedAt)} · {readingLabel(post.readingMinutes)}</div>
      </div>
      <Thumb slug={post.slug} image={mediaSrc(post.heroImage)} alt={post.heroAlt} />
    </Link>
  );
}
