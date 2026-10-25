// Validates content/ against docs/CONTENT-MODEL.md. No dependencies. Run: node scripts/validate-content.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');
const problems = [];
const bad = (where, msg) => problems.push(`${where}: ${msg}`);

const readJson = (f) => {
  try { return JSON.parse(readFileSync(join(root, f), 'utf8')); }
  catch (e) { bad(f, 'invalid or missing JSON (' + e.message + ')'); return []; }
};

const slugRe = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const authors = readJson('authors.json');
const series = readJson('series.json');
const tags = readJson('tags.json');
for (const [name, list] of [['authors.json', authors], ['series.json', series], ['tags.json', tags]]) {
  const seen = new Set();
  for (const item of list) {
    if (!slugRe.test(item.slug || '')) bad(name, `bad slug "${item.slug}"`);
    if (seen.has(item.slug)) bad(name, `duplicate slug "${item.slug}"`);
    seen.add(item.slug);
  }
}
const has = (list, slug) => list.some((x) => x.slug === slug);

// charts
const chartIds = new Set();
const chartDir = join(root, 'charts');
if (existsSync(chartDir)) {
  for (const f of readdirSync(chartDir).filter((f) => f.endsWith('.json'))) {
    const c = JSON.parse(readFileSync(join(chartDir, f), 'utf8'));
    const where = 'charts/' + f;
    if (c.id + '.json' !== f) bad(where, 'id must match file name');
    chartIds.add(c.id);
    if (!Array.isArray(c.x) || !Array.isArray(c.series) || !c.series.length) { bad(where, 'needs x and series'); continue; }
    for (const s of c.series) {
      if (!Array.isArray(s.values) || s.values.length !== c.x.length) bad(where, `series "${s.name}" length must equal x length`);
    }
    if (c.isSample !== true && !c.source) bad(where, 'real data needs a source');
  }
}

// posts
const parse = (text) => {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    let v = line.slice(i + 1).trim();
    if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean);
    else if (v === 'true') v = true;
    else if (v === 'false') v = false;
    fm[line.slice(0, i).trim()] = v;
  }
  return { fm, body: m[2] };
};

const postDir = join(root, 'posts');
const files = existsSync(postDir) ? readdirSync(postDir).filter((f) => f.endsWith('.md')) : [];
const slugs = new Set();
for (const f of files) {
  const where = 'posts/' + f;
  const nameM = f.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.md$/);
  if (!nameM) { bad(where, 'file name must be YYYY-MM-DD-slug.md'); continue; }
  const p = parse(readFileSync(join(postDir, f), 'utf8'));
  if (!p) { bad(where, 'missing front matter'); continue; }
  const { fm, body } = p;
  for (const k of ['slug', 'title', 'dek', 'series', 'author', 'access', 'status']) if (!fm[k]) bad(where, `missing "${k}"`);
  if (fm.slug && fm.slug !== nameM[2]) bad(where, 'slug must match file name');
  if (slugs.has(fm.slug)) bad(where, 'duplicate slug'); slugs.add(fm.slug);
  if (fm.title && fm.title.length > 120) bad(where, 'title over 120 chars');
  if (fm.dek && fm.dek.length > 200) bad(where, 'dek over 200 chars');
  if (fm.series && !has(series, fm.series)) bad(where, `unknown series "${fm.series}"`);
  if (fm.author && !has(authors, fm.author)) bad(where, `unknown author "${fm.author}"`);
  const t = Array.isArray(fm.tags) ? fm.tags : [];
  if (t.length > 6) bad(where, 'more than 6 tags');
  for (const x of t) if (!has(tags, x)) bad(where, `unknown tag "${x}"`);
  if (!['free', 'paid'].includes(fm.access)) bad(where, 'access must be free or paid');
  if (!['draft', 'scheduled', 'published'].includes(fm.status)) bad(where, 'status must be draft, scheduled or published');
  if (['scheduled', 'published'].includes(fm.status) && !fm.publishedAt) bad(where, 'publishedAt required');
  if (fm.heroImage && !fm.heroAlt) bad(where, 'heroImage needs heroAlt');
  if (fm.access === 'paid' && !body.includes('<!--more-->')) bad(where, 'paid post needs <!--more--> paywall break');
  for (const m of body.matchAll(/\{\{chart:([a-z0-9-]+)\}\}/g)) if (!chartIds.has(m[1])) bad(where, `unknown chart "${m[1]}"`);
}

if (problems.length) {
  console.log(problems.join('\n'));
  console.log(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`OK: ${files.length} post(s), ${chartIds.size} chart(s), ${series.length} series, ${tags.length} tags.`);
