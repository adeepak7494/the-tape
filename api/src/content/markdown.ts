export type Access = 'free' | 'paid';
export type Status = 'draft' | 'scheduled' | 'published';

export type ParsedPost = {
  slug: string;
  title: string;
  dek: string;
  series: string;
  author: string;
  tags: string[];
  access: Access;
  status: Status;
  publishedAt: string | null;
  heroImage: string | null;
  heroAlt: string | null;
  featured: boolean;
  seoDescription: string | null;
  body: string;
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MORE = '<!--more-->';

export function parsePost(text: string): ParsedPost | { error: string } {
  const match = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { error: 'missing front matter' };
  const fm: Record<string, unknown> = {};
  for (const line of match[1].split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    let value: unknown = line.slice(i + 1).trim();
    if (typeof value === 'string' && value.startsWith('[') && value.endsWith(']')) {
      value = value.slice(1, -1).split(',').map((part) => part.trim()).filter(Boolean);
    } else if (value === 'true') value = true;
    else if (value === 'false') value = false;
    fm[line.slice(0, i).trim()] = value;
  }
  const tags = Array.isArray(fm.tags) ? fm.tags.map(String) : typeof fm.tags === 'string' && fm.tags ? [fm.tags] : [];
  return {
    slug: stringField(fm.slug),
    title: stringField(fm.title),
    dek: stringField(fm.dek),
    series: stringField(fm.series),
    author: stringField(fm.author),
    tags,
    access: fm.access === 'paid' ? 'paid' : fm.access === 'free' ? 'free' : (stringField(fm.access) as Access),
    status: (['draft', 'scheduled', 'published'].includes(String(fm.status)) ? fm.status : stringField(fm.status)) as Status,
    publishedAt: fm.publishedAt ? stringField(fm.publishedAt) : null,
    heroImage: fm.heroImage ? stringField(fm.heroImage) : null,
    heroAlt: fm.heroAlt ? stringField(fm.heroAlt) : null,
    featured: fm.featured === true,
    seoDescription: fm.seoDescription ? stringField(fm.seoDescription) : null,
    body: match[2].replace(/^\n/, '').replace(/\s+$/, ''),
  };
}

function stringField(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}

export function splitBody(body: string): { previewMd: string; paidMd: string } {
  const at = body.indexOf(MORE);
  if (at < 0) return { previewMd: body.replace(/\s+$/, ''), paidMd: '' };
  return {
    previewMd: body.slice(0, at).replace(/\s+$/, ''),
    paidMd: body.slice(at + MORE.length).replace(/^\s+/, '').replace(/\s+$/, ''),
  };
}

export function chartIdsIn(body: string): string[] {
  return [...body.matchAll(/\{\{chart:([a-z0-9-]+)\}\}/g)].map((match) => match[1]);
}

export function toMarkdown(post: ParsedPost): string {
  const lines = ['---', `slug: ${post.slug}`, `title: ${post.title}`, `dek: ${post.dek}`, `series: ${post.series}`, `author: ${post.author}`];
  if (post.tags.length) lines.push(`tags: [${post.tags.join(', ')}]`);
  lines.push(`access: ${post.access}`, `status: ${post.status}`);
  if (post.publishedAt) lines.push(`publishedAt: ${post.publishedAt}`);
  if (post.heroImage) {
    lines.push(`heroImage: ${post.heroImage}`);
    lines.push(`heroAlt: ${post.heroAlt ?? ''}`);
  }
  lines.push(`featured: ${post.featured ? 'true' : 'false'}`);
  if (post.seoDescription) lines.push(`seoDescription: ${post.seoDescription}`);
  lines.push('---', '', post.body.replace(/\s+$/, ''), '');
  return lines.join('\n');
}

export function validatePost(post: ParsedPost, known: { series: Set<string>; authors: Set<string>; tags: Set<string>; charts: Set<string> }): string[] {
  const problems: string[] = [];
  const bad = (message: string) => problems.push(message);
  for (const key of ['slug', 'title', 'dek', 'series', 'author', 'access', 'status'] as const) {
    if (!post[key]) bad(`missing "${key}"`);
  }
  if (post.slug && !SLUG.test(post.slug)) bad('slug must be lowercase letters, digits and hyphens');
  if (post.title.length > 120) bad('title over 120 chars');
  if (post.dek.length > 200) bad('dek over 200 chars');
  if (post.series && !known.series.has(post.series)) bad(`unknown series "${post.series}"`);
  if (post.author && !known.authors.has(post.author)) bad(`unknown author "${post.author}"`);
  if (post.tags.length > 6) bad('more than 6 tags');
  for (const tag of post.tags) if (!known.tags.has(tag)) bad(`unknown tag "${tag}"`);
  if (!['free', 'paid'].includes(post.access)) bad('access must be free or paid');
  if (!['draft', 'scheduled', 'published'].includes(post.status)) bad('status must be draft, scheduled or published');
  if (['scheduled', 'published'].includes(post.status) && !post.publishedAt) bad('publishedAt required');
  if (post.publishedAt && Number.isNaN(new Date(post.publishedAt).getTime())) bad('publishedAt is not a valid date');
  if (post.heroImage && !post.heroAlt) bad('heroImage needs heroAlt');
  if ([post.title, post.dek, post.slug, post.heroImage, post.heroAlt, post.seoDescription].some((value) => value?.includes('\n'))) {
    bad('front matter fields cannot contain newlines');
  }
  if (post.body.length > 500_000) bad('body is too long');
  if (post.access === 'paid' && !post.body.includes(MORE)) bad('paid post needs <!--more--> paywall break');
  for (const id of chartIdsIn(post.body)) if (!known.charts.has(id)) bad(`unknown chart "${id}"`);
  return problems;
}

export function fileNameFor(post: ParsedPost, updatedAt: Date): string {
  const day = (post.publishedAt ?? formatDay(updatedAt)).slice(0, 10);
  return `${day}-${post.slug}.md`;
}

function formatDay(date: Date): string {
  const shifted = new Date(date.getTime() + 330 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}
