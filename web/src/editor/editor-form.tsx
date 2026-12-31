'use client';

import { MarkdownBody } from '@/components/markdown-body';
import { postJson } from '@/lib/http';
import { errorText, fromLocalInput, slugify, toLocalInput } from '@/lib/format';
import type { Access, Author, Chart, EditorPost, Series, Status, Tag } from '@/lib/types';
import { Accordion, Badge, Button, Checkbox, Chip, Group, SegmentedControl, Select, Textarea, TextInput } from '@mantine/core';
import { DateTimePicker } from '@mantine/dates';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useRef, useState } from 'react';
import { STATUS_COLOR } from './desk-list';
import { TapeEditor } from './tape-editor';

type Fields = {
  slug: string;
  title: string;
  dek: string;
  series: string;
  author: string;
  tags: string[];
  access: Access;
  publishedAt: string;
  heroImage: string;
  heroAlt: string;
  featured: boolean;
  seoDescription: string;
};

// Two versions are equal when they would save the same thing.
function versionOf(fields: Fields) {
  return JSON.stringify([
    fields.slug, fields.title, fields.dek, fields.series, fields.author, [...fields.tags].sort(), fields.access,
    fields.publishedAt, fields.heroImage.trim(), fields.heroAlt.trim(), fields.featured, fields.seoDescription.trim(),
  ]);
}

function fieldsOf(post: EditorPost): Fields {
  return {
    slug: post.slug,
    title: post.title,
    dek: post.dek,
    series: post.series.slug,
    author: post.author.slug,
    tags: post.tags.map((tag) => tag.slug),
    access: post.access,
    publishedAt: toLocalInput(post.publishedAt),
    heroImage: post.heroImage ?? '',
    heroAlt: post.heroAlt ?? '',
    featured: post.featured,
    seoDescription: post.seoDescription ?? '',
  };
}

const NO_BREAK = 'Subscriber posts need a paywall break. Insert one, or set Access to Free.';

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
  const [status, setStatus] = useState<Status>(post?.status ?? 'draft');
  const [view, setView] = useState<'write' | 'preview'>('write');
  const [panels, setPanels] = useState<string[]>(['publishing', 'topics']);
  const [savedVersion, setSavedVersion] = useState(() => (post ? versionOf(fieldsOf(post)) : ''));
  // The editor's own rendering of the saved text; null until it has loaded.
  const [savedBody, setSavedBody] = useState<string | null>(null);
  const bodyRef = useRef(post?.body ?? '');
  const originalSlug = useRef(post?.slug ?? null);
  const statusRef = useRef<Status>(post?.status ?? 'draft');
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
    setSavedVersion(versionOf(fieldsOf(next)));
    setSavedBody(null);
    originalSlug.current = next.slug;
    setStatus(next.status);
    statusRef.current = next.status;
    setEditorKey((key) => key + 1);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const status = statusRef.current;
    if (status === 'scheduled' && !publishedAt) {
      setError('Choose a time before scheduling.');
      return;
    }
    // The API enforces the same rule; checking here says so before anything is sent.
    if (access === 'paid' && !bodyRef.current.includes('<!--more-->')) {
      setError(NO_BREAK);
      setNotice('');
      setPanels((open) => (open.includes('publishing') ? open : [...open, 'publishing']));
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
    setSavedVersion(versionOf({ ...fieldsOf(saved), tags: payload.tags }));
    setSavedBody(payload.body);
    setNotice('Saved.');
    setStatus(saved.status);
    statusRef.current = saved.status;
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

  const version = versionOf({
    slug, title, dek, series: seriesSlug, author: authorSlug, tags: chosenTags, access, publishedAt, heroImage, heroAlt, featured, seoDescription,
  });
  const dirty = version !== savedVersion || (savedBody !== null && markdown !== savedBody);
  const unchanged = Boolean(post) && !dirty;

  const marker = markdown.indexOf('<!--more-->');
  const missingBreak = access === 'paid' && marker === -1;
  // Drop the message as soon as the problem is fixed.
  const shownError = error === NO_BREAK && !missingBreak ? '' : error;
  const preview = marker === -1 ? markdown : markdown.slice(0, marker);
  const paid = marker === -1 ? '' : markdown.slice(marker + '<!--more-->'.length);

  return (
    <main className="desk">
      <form
        onSubmit={onSubmit}
        onKeyDown={(event) => {
          // Enter in a text field would "click" the first submit button and move the post to draft.
          const target = event.target as HTMLElement;
          if (event.key === 'Enter' && target instanceof HTMLInputElement && target.form === event.currentTarget) event.preventDefault();
        }}
        onInvalidCapture={() => {
          // A required field may sit in a closed panel or the hidden writing view.
          setPanels(['publishing', 'topics', 'cover', 'address', 'file']);
          setView('write');
        }}
      >
        <div className="desk-bar">
          <div className="wrap">
            <Group gap="sm">
              <Link href="/editor" className="meta">← Desk</Link>
              <Badge variant="light" color={STATUS_COLOR[status]}>{post ? status : 'new'}</Badge>
              <span className="meta" role="status">{busy ? 'Saving…' : post && dirty ? 'Unsaved changes' : notice}</span>
            </Group>
            <SegmentedControl size="xs" aria-label="View" value={view} onChange={(value) => setView(value as 'write' | 'preview')}
              data={[{ value: 'write', label: 'Write' }, { value: 'preview', label: 'Preview' }]} />
            <Group gap="xs">
              <Button type="submit" variant="default" disabled={busy || (status === 'draft' && unchanged)} onClick={() => { statusRef.current = 'draft'; }}>{status === 'draft' ? 'Save draft' : 'Move to draft'}</Button>
              <Button type="submit" variant="default" disabled={busy || (status === 'scheduled' && unchanged)} onClick={() => { statusRef.current = 'scheduled'; }}>Schedule</Button>
              <Button type="submit" disabled={busy || (status === 'published' && unchanged)} onClick={() => { statusRef.current = 'published'; }}>{status === 'published' ? 'Update' : 'Publish'}</Button>
            </Group>
          </div>
        </div>

        <div className="wrap desk-grid">
          <div className="desk-main">
            {shownError ? <p className="err" role="alert">{shownError}</p> : null}
            <div hidden={view !== 'write'}>
              <Textarea aria-label="Title" variant="unstyled" autosize minRows={1} value={title} maxLength={120} required withAsterisk={false} placeholder="Title"
                classNames={{ input: 'title-input' }}
                onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
                onChange={(event) => {
                  const value = event.target.value.replace(/\n/g, ' ');
                  setTitle(value);
                  if (!slugLocked && !slugTouched) setSlug(slugify(value));
                }} />
              <Textarea aria-label="Dek" variant="unstyled" autosize minRows={1} value={dek} maxLength={200} required placeholder="One line that says why to read this"
                classNames={{ input: 'dek-input' }}
                onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
                onChange={(event) => setDek(event.target.value.replace(/\n/g, ' '))} />
              <TapeEditor key={editorKey} markdown={markdown} charts={chartList} onMarkdown={remember} onLoaded={setSavedBody} onChart={(chart) => {
                setChartList((current) => [...current.filter((item) => item.id !== chart.id), chart].sort((a, b) => a.id.localeCompare(b.id)));
              }} />
              <p className="meta hint">Type ## for a heading, - for a list, &gt; for a quote.</p>
            </div>
            {view === 'preview' ? (
              <article className="preview-pane">
                <h1>{title || 'Untitled'}</h1>
                {dek ? <p className="dek">{dek}</p> : null}
                {preview.trim() ? <MarkdownBody markdown={preview} charts={chartList} fade={marker !== -1} /> : <p className="meta">Nothing written yet.</p>}
                {marker !== -1 ? <div className="paybreak">Subscribers continue</div> : null}
                {paid.trim() ? <MarkdownBody markdown={paid} charts={chartList} /> : null}
              </article>
            ) : null}
          </div>

          <aside aria-label="Post settings">
            <Accordion multiple variant="separated" value={panels} onChange={setPanels}>
              <Accordion.Item value="publishing">
                <Accordion.Control>Publishing</Accordion.Control>
                <Accordion.Panel>
                  <Select label="Access" allowDeselect={false} value={access} onChange={(value) => { if (value) setAccess(value as Access); }}
                    description={access === 'paid' ? 'Text after the paywall break is for subscribers.' : undefined}
                    error={missingBreak ? 'No paywall break yet.' : undefined}
                    data={[{ value: 'free', label: 'Free' }, { value: 'paid', label: 'Subscribers' }]} />
                  <DateTimePicker mt="sm" label="Publish time, Asia/Kolkata" clearable placeholder="Not set" valueFormat="D MMM YYYY, HH:mm"
                    value={publishedAt ? `${publishedAt.replace('T', ' ')}:00` : null}
                    onChange={(value) => setPublishedAt(value ? value.replace(' ', 'T').slice(0, 16) : '')} />
                  <Select mt="sm" label="Author" allowDeselect={false} value={authorSlug} onChange={(value) => { if (value) setAuthorSlug(value); }}
                    data={authors.map((item) => ({ value: item.slug, label: item.name }))} />
                  <Checkbox mt="md" label="Featured on the home page" checked={featured} onChange={(event) => setFeatured(event.target.checked)} />
                </Accordion.Panel>
              </Accordion.Item>

              <Accordion.Item value="topics">
                <Accordion.Control>Series and topics</Accordion.Control>
                <Accordion.Panel>
                  <Select label="Series" allowDeselect={false} value={seriesSlug} onChange={(value) => { if (value) setSeriesSlug(value); }}
                    data={series.map((item) => ({ value: item.slug, label: item.name }))} />
                  <p className="meta topic-count">Topics, {chosenTags.length} of 6</p>
                  <Chip.Group multiple value={chosenTags} onChange={(next) => { if (next.length <= 6) setChosenTags(next); }}>
                    <Group gap={6}>
                      {tags.map((tag) => (
                        <Chip key={tag.slug} value={tag.slug} size="xs" disabled={chosenTags.length >= 6 && !chosenTags.includes(tag.slug)}>{tag.label}</Chip>
                      ))}
                    </Group>
                  </Chip.Group>
                </Accordion.Panel>
              </Accordion.Item>

              <Accordion.Item value="cover">
                <Accordion.Control>Cover image</Accordion.Control>
                <Accordion.Panel>
                  <TextInput label="Image path" value={heroImage} placeholder="content/images/example.jpg" onChange={(event) => setHeroImage(event.target.value)} />
                  <TextInput mt="sm" label="Alt text" value={heroAlt} onChange={(event) => setHeroAlt(event.target.value)} />
                </Accordion.Panel>
              </Accordion.Item>

              <Accordion.Item value="address">
                <Accordion.Control>Web address and search</Accordion.Control>
                <Accordion.Panel>
                  <TextInput label="Slug" value={slug} required disabled={slugLocked} pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    description={slugLocked ? 'The address stays fixed once a publish time is set.' : undefined}
                    onChange={(event) => { setSlugTouched(true); setSlug(event.target.value); }} />
                  <Textarea mt="sm" label="SEO description" autosize minRows={3} value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} />
                </Accordion.Panel>
              </Accordion.Item>

              <Accordion.Item value="file">
                <Accordion.Control>Markdown file</Accordion.Control>
                <Accordion.Panel>
                  <Group gap="xs">
                    <Button variant="default" onClick={() => fileRef.current?.click()}>Import</Button>
                    <Button variant="default" onClick={() => void onExport()}>Export</Button>
                  </Group>
                  <input ref={fileRef} type="file" accept=".md,text/markdown" hidden onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void onImport(file);
                  }} />
                  <p className="meta topic-count">Export downloads the last saved file.</p>
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion>
          </aside>
        </div>
      </form>
    </main>
  );
}
