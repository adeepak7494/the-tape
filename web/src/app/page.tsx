import { getPosts, getSeriesList, getTags } from '@/lib/api';
import { formatDate, mediaSrc, readingLabel } from '@/lib/format';
import { SignupForm } from '@/components/signup-form';
import { Thumb } from '@/components/thumb';
import type { PostCard } from '@/lib/types';
import Link from 'next/link';
import { Suspense } from 'react';

export default function Page() {
  return (
    <Suspense fallback={<p className="wrap" style={{ padding: '48px 0' }}>Loading…</p>}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const [posts, series, tags] = await Promise.all([getPosts(), getSeriesList(), getTags()]);
  const list = posts ?? [];
  const lead = list.find((post) => post.featured) ?? list[0];
  const rest = list.filter((post) => post.slug !== lead?.slug);
  const side = rest.slice(0, 3);
  const latest = rest.slice(3, 9);

  return (
    <main>
      <nav className="tabs">
        <div className="wrap">
          {(series ?? []).map((item) => (
            <Link key={item.slug} href={`/series/${item.slug}`}>{item.name}</Link>
          ))}
        </div>
      </nav>
      <section className="wrap hero">
        {lead ? <Lead post={lead} /> : <p className="dek">No posts published yet.</p>}
        {side.length > 0 ? (
          <div className="side">
            {side.map((post) => (
              <Link key={post.slug} href={`/posts/${post.slug}`}>
                <div className="kicker">{post.series.name}</div>
                <h3>{post.title}</h3>
                <div className="meta">{post.author.name} · {readingLabel(post.readingMinutes)}</div>
              </Link>
            ))}
          </div>
        ) : null}
      </section>
      {latest.length > 0 ? (
        <section className="wrap" style={{ paddingTop: 8 }}>
          <div className="sechead"><h2>Latest</h2></div>
          <div className="grid3">
            {latest.map((post) => (
              <Link key={post.slug} href={`/posts/${post.slug}`}>
                <Thumb slug={post.slug} image={mediaSrc(post.heroImage)} alt={post.heroAlt} />
                <div className="kicker">{post.series.name}</div>
                <h3>{post.title}</h3>
                <div className="meta">{formatDate(post.publishedAt)} · {readingLabel(post.readingMinutes)}</div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <section className="wrap" id="series" style={{ paddingTop: 56 }}>
        <div className="sechead"><h2>Series</h2></div>
        <div className="series">
          {(series ?? []).map((item) => (
            <Link key={item.slug} href={`/series/${item.slug}`}>
              <div className="kicker">{item.cadence}</div>
              <h3>{item.name}</h3>
              <p>{item.blurb}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className="wrap" style={{ paddingTop: 48 }}>
        <h2 style={{ fontSize: 28, marginBottom: 16 }}>Browse by topic</h2>
        <div className="chips">
          {(tags ?? []).map((tag) => (
            <Link key={tag.slug} href={`/topics/${tag.slug}`}>{tag.label}</Link>
          ))}
        </div>
      </section>
      <section className="wrap" id="signup" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <div className="signup">
          <div className="l"><h2>One email on Sunday evening</h2><p>The week’s posts, the trade journal entry, and one chart worth studying. This is an email list only. To read subscriber posts, <Link href="/join" style={{ textDecoration: 'underline' }}>create a free account</Link>.</p></div>
          <div className="r">
            <SignupForm mode="newsletter" source="home" id="home-email" button="Get the Sunday email" layout="row" />
          </div>
        </div>
      </section>
    </main>
  );
}

function Lead({ post }: { post: PostCard }) {
  return (
    <Link className="lead" href={`/posts/${post.slug}`}>
      <Thumb slug={post.slug} image={mediaSrc(post.heroImage)} alt={post.heroAlt} />
      <div>
        <div className="kicker">{post.series.name}</div>
        <h1>{post.title}</h1>
        <p className="dek">{post.dek}</p>
        <div className="meta">{post.author.name} · {formatDate(post.publishedAt)} · {readingLabel(post.readingMinutes)}</div>
      </div>
    </Link>
  );
}
