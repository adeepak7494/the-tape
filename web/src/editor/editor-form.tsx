'use client';

import { MarkdownBody } from '@/components/markdown-body';
import { postJson } from '@/lib/http';
import { errorText, fromLocalInput, slugify, toLocalInput } from '@/lib/format';
import type { Access, Author, Chart, EditorPost, Series, Status, Tag } from '@/lib/types';
import { useRouter } from 'next/navigation';
import { FormEvent, useRef, useState } from 'react';
import { TapeEditor } from './tape-editor';

export function EditorForm({
  post,
  series,
  authors,
  tags,
  charts,
}: {
  post: EditorPost | null;
  series: Series[];
  authors: Author[];
  tags: Tag[];
  charts: Chart[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(post?.title ?? '');
  const [dek, setDek] = useState(post?.dek ?? '');
  const [slug, setSlug] = useState(post?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [slugLocked, setSlugLocked] = useState(Boolean(post?.publishedAt));
  const [seriesSlug, setSeriesSlug] = useState(post?.series.slug ?? series[0]?.slug ?? '');
  const [authorSlug, setAuthorSlug] = useState(post?.author.slug ?? authors[0]?.slug ?? '');
  const [chosenTags, setChosenTags] = useState<string[]>(post?.tags.map((tag) => tag.slug) ?? []);
  const [access, setAccess] = useState<Access>(post?.access ?? 'free');
  const [featured, setFeatured] = useState(post?.featured ?? false);
  const [heroImage, setHeroImage] = useState(post?.heroImage ?? '');
  const [heroAlt, setHeroAlt] = useState(post?.heroAlt ?? '');
  const [seoDescription, setSeoDescription] = useState(post?.seoDescription ?? '');
  const [publishedAt, setPublishedAt] = useState(toLocalInput(post?.publishedAt ?? null));
  const [markdown, setMarkdown] = useState(post?.body ?? '');
  const [chartList, setChartList] = useState(charts);
  const [editorKey, setEditorKey] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef(post?.body ?? '');
  const originalSlug = useRef(post?.slug ?? null);
  const statusRef = useRef<Status>('draft');
  const fileRef = useRef<HTMLInputElement>(null);

  function remember(value: string) {
    bodyRef.current = value;
    setMarkdown(value);
  }

  function apply(next: EditorPost) {
    setTitle(next.title);
    setDek(next.dek);
    setSlug(next.slug);
    setSlugTouched(true);
    setSlugLocked(Boolean(next.publishedAt));
    setSeriesSlug(next.series.slug);
    setAuthorSlug(next.author.slug);
    setChosenTags(next.tags.map((tag) => tag.slug));
    setAccess(next.access);
    setFeatured(next.featured);
    setHeroImage(next.heroImage ?? '');
    setHeroAlt(next.heroAlt ?? '');
    setSeoDescription(next.seoDescription ?? '');
    setPublishedAt(toLocalInput(next.publishedAt));
    remember(next.body);
    originalSlug.current = next.slug;
    setEditorKey((key) => key + 1);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const status = statusRef.current;
    if (status === 'scheduled' && !publishedAt) {
      setError('Choose a time before scheduling.');
      return;
    }
    setError('');
    setNotice('');
    setBusy(true);
    const payload = {
      slug,
      title,
      dek,
      series: seriesSlug,
      author: authorSlug,
      tags: chosenTags,
      access,
      status,
      publishedAt: fromLocalInput(publishedAt),
      heroImage: heroImage.trim() || null,
      heroAlt: heroAlt.trim() || null,
      featured,
      seoDescription: seoDescription.trim() || null,
      body: bodyRef.current,
    };
    const path = originalSlug.current ? `/backend/editor/posts/${encodeURIComponent(originalSlug.current)}` : '/backend/editor/posts';
    const result = await postJson(path, payload);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const saved = result.body as unknown as EditorPost;
    if (!saved.slug) {
      setError('The desk saved the post but did not return it.');
      return;
    }
    originalSlug.current = saved.slug;
    setSlug(saved.slug);
    setSlugLocked(Boolean(saved.publishedAt));
    setPublishedAt(toLocalInput(saved.publishedAt));
    setNotice('Saved.');
    if (!post || post.slug !== saved.slug) {
      router.replace(`/editor/${saved.slug}`);
    }
    router.refresh();
  }

  async function onImport(file: File) {
    setError('');
    setNotice('');
    const markdownFile = await file.text();
    const result = await postJson('/backend/editor/import', { markdown: markdownFile });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const saved = result.body as unknown as EditorPost;
    if (!saved.slug || typeof saved.body !== 'string') {
      setError(errorText(null, 'Import did not return a post.'));
      return;
    }
    apply(saved);
    setNotice('Imported.');
    router.replace(`/editor/${saved.slug}`);
    router.refresh();
  }

  async function onExport() {
    const current = originalSlug.current;
    if (!current) {
      setError('Save the post before exporting.');
      return;
    }
    const res = await fetch(`/backend/editor/posts/${encodeURIComponent(current)}/export`);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
      setError(errorText(body, 'Could not export.'));
      return;
    }
    const blob = await res.blob();
    const match = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = match?.[1] ?? `${current}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const marker = markdown.indexOf('<!--more-->');
  const preview = marker === -1 ? markdown : markdown.slice(0, marker);
  const paid = marker === -1 ? '' : markdown.slice(marker + '<!--more-->'.length);

  return (
    <main>
      <form className="wrap editor-grid" onSubmit={onSubmit}>
        <div className="fields">
          <h1 style={{ fontSize: 36, marginBottom: 8 }}>{post ? 'Edit post' : 'New post'}</h1>
          {error ? <p className="err">{error}</p> : null}
          {notice ? <p className="meta">{notice}</p> : null}
          <div className="field">
            <label htmlFor="post-title">Title</label>
            <input id="post-title" value={title} maxLength={120} required onChange={(event) => {
              const value = event.target.value;
              setTitle(value);
              if (!slugLocked && !slugTouched) setSlug(slugify(value));
            }} />
          </div>
          <div className="field">
            <label htmlFor="post-dek">Dek</label>
            <input id="post-dek" value={dek} maxLength={200} required onChange={(event) => setDek(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="post-slug">Slug</label>
            <input id="post-slug" value={slug} required disabled={slugLocked} pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(event) => { setSlugTouched(true); setSlug(event.target.value); }} />
            {slugLocked ? <p className="meta">The address stays fixed once a publish time is set.</p> : null}
          </div>
          <div className="field">
            <label htmlFor="post-series">Series</label>
            <select id="post-series" value={seriesSlug} required onChange={(event) => setSeriesSlug(event.target.value)}>
              {series.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="post-author">Author</label>
            <select id="post-author" value={authorSlug} required onChange={(event) => setAuthorSlug(event.target.value)}>
              {authors.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </div>
          <div className="field">
            <div className="meta" style={{ marginBottom: 8 }}>Topics, up to 6</div>
            <div className="checks">
              {tags.map((tag) => (
                <label key={tag.slug}>
                  <input
                    type="checkbox"
                    checked={chosenTags.includes(tag.slug)}
                    onChange={() => setChosenTags((current) => current.includes(tag.slug) ? current.filter((item) => item !== tag.slug) : current.length >= 6 ? current : [...current, tag.slug])}
                  /> {tag.label}
                </label>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="post-access">Access</label>
            <select id="post-access" value={access} onChange={(event) => setAccess(event.target.value as Access)}>
              <option value="free">Free</option>
              <option value="paid">Subscribers</option>
            </select>
            {access === 'paid' ? <p className="meta">Add one paywall break. Text after it is for subscribers.</p> : null}
          </div>
          <div className="field">
            <label><input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} /> Featured on the home page</label>
          </div>
          <div className="field">
            <label htmlFor="post-hero">Hero image path</label>
            <input id="post-hero" value={heroImage} placeholder="content/images/example.jpg" onChange={(event) => setHeroImage(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="post-alt">Hero alt text</label>
            <input id="post-alt" value={heroAlt} onChange={(event) => setHeroAlt(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="post-seo">SEO description</label>
            <input id="post-seo" value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="post-when">Publish time, Asia/Kolkata</label>
            <input id="post-when" type="datetime-local" value={publishedAt} onChange={(event) => setPublishedAt(event.target.value)} />
          </div>
          <TapeEditor key={editorKey} markdown={markdown} charts={chartList} onMarkdown={remember} onChart={(chart) => {
            setChartList((current) => [...current.filter((item) => item.id !== chart.id), chart].sort((a, b) => a.id.localeCompare(b.id)));
          }} />
          <div className="actions">
            <button className="btn dark" type="submit" disabled={busy} onClick={() => { statusRef.current = 'draft'; }}>Save draft</button>
            <button className="btn" type="submit" disabled={busy} onClick={() => { statusRef.current = 'scheduled'; }}>Schedule</button>
            <button className="btn" type="submit" disabled={busy} onClick={() => { statusRef.current = 'published'; }}>Publish</button>
            <button className="btn ghost" type="button" onClick={() => fileRef.current?.click()}>Import Markdown</button>
            <button className="btn ghost" type="button" onClick={() => void onExport()}>Export</button>
            <input ref={fileRef} type="file" accept=".md,text/markdown" hidden onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void onImport(file);
            }} />
          </div>
          <p className="meta">Export downloads the last saved file.</p>
        </div>
        <div className="preview">
          <div className="sechead"><h2>Reader preview</h2></div>
          <div className="preview-pane">
            {preview.trim() ? <MarkdownBody markdown={preview} charts={chartList} fade={marker !== -1} /> : <p className="meta">The preview shows up here.</p>}
            {marker !== -1 ? <div className="paybreak">Subscribers continue</div> : null}
            {paid.trim() ? <MarkdownBody markdown={paid} charts={chartList} /> : null}
          </div>
        </div>
      </form>
    </main>
  );
}
