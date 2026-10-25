import { Injectable } from '@nestjs/common';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { contentDir } from '../env';
import { DatabaseService } from '../db/database.service';
import { assertChartData, ChartData } from './csv';
import { parsePost, ParsedPost, splitBody, validatePost } from './markdown';

function readJson(path: string): Array<Record<string, string | number>> {
  return JSON.parse(readFileSync(path, 'utf8')) as Array<Record<string, string | number>>;
}

@Injectable()
export class ImportService {
  constructor(private readonly db: DatabaseService) {}

  async seedWriter(): Promise<void> {
    const email = (process.env.EDITOR_EMAIL ?? '').trim().toLowerCase();
    const password = process.env.EDITOR_PASSWORD ?? '';
    if (!email || !password) throw new Error('EDITOR_EMAIL and EDITOR_PASSWORD are required');
    const passwordHash = await bcrypt.hash(password, 10);
    await this.db.query(
      `INSERT INTO writer_users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING`,
      [email, passwordHash],
    );
  }

  async importCatalogs(): Promise<void> {
    const root = contentDir();
    const authors = readJson(join(root, 'authors.json'));
    const series = readJson(join(root, 'series.json'));
    const tags = readJson(join(root, 'tags.json'));
    await this.db.tx(async (query) => {
      for (const author of authors) {
        await query(
          `INSERT INTO authors (slug, name, bio, photo, role) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, bio = EXCLUDED.bio, photo = EXCLUDED.photo, role = EXCLUDED.role`,
          [author.slug, author.name ?? '', author.bio ?? '', author.photo ?? '', author.role ?? ''],
        );
      }
      for (const item of series) {
        await query(
          `INSERT INTO series (slug, name, blurb, cadence, sort) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, blurb = EXCLUDED.blurb, cadence = EXCLUDED.cadence, sort = EXCLUDED.sort`,
          [item.slug, item.name ?? '', item.blurb ?? '', item.cadence ?? '', Number(item.sort ?? 0)],
        );
      }
      for (const tag of tags) {
        await query(
          `INSERT INTO tags (slug, label) VALUES ($1, $2)
           ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label`,
          [tag.slug, tag.label ?? tag.slug],
        );
      }
    });
  }

  async importCharts(): Promise<number> {
    const charts = this.readChartFiles();
    await this.db.tx(async (query) => {
      for (const chart of charts) await upsertChart(query, chart);
    });
    return charts.length;
  }

  async importPosts(): Promise<number> {
    const posts = this.readPostFiles();
    const known = await this.knownSets(new Set(this.readChartFiles().map((chart) => chart.id)));
    const problems: string[] = [];
    for (const post of posts) problems.push(...validatePost(post.post, known).map((problem) => `${post.where}: ${problem}`));
    if (problems.length) throw new Error(problems.join('\n'));
    await this.db.tx(async (query) => {
      for (const post of posts) await upsertPost(query, post.post);
    });
    return posts.length;
  }

  async importAll(): Promise<{ posts: number; charts: number }> {
    await this.importCatalogs();
    const charts = await this.importCharts();
    const posts = await this.importPosts();
    return { posts, charts };
  }

  async counts(): Promise<{ posts: number }> {
    const rows = await this.db.query<{ posts: number }>(`SELECT count(*)::int AS posts FROM posts`);
    return rows[0];
  }

  private readChartFiles(): Array<{ id: string; title: string; subtitle: string; type: string; xLabel: string; yLabel: string; isSample: boolean; source: string; data: ChartData }> {
    const dir = join(contentDir(), 'charts');
    if (!existsSync(dir)) return [];
    const charts = [];
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
      const raw = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Record<string, unknown>;
      const data: ChartData = { x: raw.x as string[], series: raw.series as ChartData['series'] };
      const problem = assertChartData(data);
      if (raw.id + '.json' !== file) throw new Error(`charts/${file}: id must match file name`);
      if (problem) throw new Error(`charts/${file}: ${problem}`);
      if (raw.isSample !== true && !raw.source) throw new Error(`charts/${file}: real data needs a source`);
      charts.push({
        id: String(raw.id),
        title: String(raw.title ?? ''),
        subtitle: String(raw.subtitle ?? ''),
        type: String(raw.type ?? 'line'),
        xLabel: String(raw.xLabel ?? ''),
        yLabel: String(raw.yLabel ?? ''),
        isSample: raw.isSample === true,
        source: String(raw.source ?? ''),
        data,
      });
    }
    return charts;
  }

  private readPostFiles(): Array<{ where: string; post: ParsedPost }> {
    const dir = join(contentDir(), 'posts');
    if (!existsSync(dir)) return [];
    const posts = [];
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.md'))) {
      const where = `posts/${file}`;
      const name = file.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.md$/);
      if (!name) throw new Error(`${where}: file name must be YYYY-MM-DD-slug.md`);
      const parsed = parsePost(readFileSync(join(dir, file), 'utf8'));
      if ('error' in parsed) throw new Error(`${where}: ${parsed.error}`);
      if (parsed.slug !== name[2]) throw new Error(`${where}: slug must match file name`);
      posts.push({ where, post: parsed });
    }
    return posts;
  }

  private async knownSets(extraCharts: Set<string>): Promise<{ series: Set<string>; authors: Set<string>; tags: Set<string>; charts: Set<string> }> {
    const [series, authors, tags, charts] = await Promise.all([
      this.db.query<{ slug: string }>(`SELECT slug FROM series`),
      this.db.query<{ slug: string }>(`SELECT slug FROM authors`),
      this.db.query<{ slug: string }>(`SELECT slug FROM tags`),
      this.db.query<{ id: string }>(`SELECT id FROM charts`),
    ]);
    const chartIds = new Set(charts.map((chart) => chart.id));
    for (const id of extraCharts) chartIds.add(id);
    return {
      series: new Set(series.map((item) => item.slug)),
      authors: new Set(authors.map((item) => item.slug)),
      tags: new Set(tags.map((item) => item.slug)),
      charts: chartIds,
    };
  }
}

export async function upsertChart(query: <T extends import('pg').QueryResultRow>(sql: string, params?: unknown[]) => Promise<T[]>, chart: { id: string; title: string; subtitle: string; type: string; xLabel: string; yLabel: string; isSample: boolean; source: string; data: ChartData }): Promise<void> {
  const problem = assertChartData(chart.data);
  if (problem) throw new Error(problem);
  if (!chart.isSample && !chart.source.trim()) throw new Error('real data needs a source');
  await query(
    `INSERT INTO charts (id, title, subtitle, type, x_label, y_label, is_sample, source, data)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
     ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, type = EXCLUDED.type,
       x_label = EXCLUDED.x_label, y_label = EXCLUDED.y_label, is_sample = EXCLUDED.is_sample, source = EXCLUDED.source, data = EXCLUDED.data`,
    [chart.id, chart.title, chart.subtitle, chart.type, chart.xLabel, chart.yLabel, chart.isSample, chart.source, JSON.stringify(chart.data)],
  );
}

export async function upsertPost(query: <T extends import('pg').QueryResultRow>(sql: string, params?: unknown[]) => Promise<T[]>, post: ParsedPost): Promise<string> {
  const { previewMd, paidMd } = splitBody(post.body);
  const rows = await query<{ id: string }>(
    `INSERT INTO posts (slug, title, dek, series_id, author_id, access, status, published_at, hero_image, hero_alt, featured, seo_description, body_md, preview_md, paid_md, updated_at)
     VALUES ($1, $2, $3, (SELECT id FROM series WHERE slug = $4), (SELECT id FROM authors WHERE slug = $5), $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, now())
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, dek = EXCLUDED.dek, series_id = EXCLUDED.series_id, author_id = EXCLUDED.author_id,
       access = EXCLUDED.access, status = EXCLUDED.status, published_at = EXCLUDED.published_at, hero_image = EXCLUDED.hero_image, hero_alt = EXCLUDED.hero_alt,
       featured = EXCLUDED.featured, seo_description = EXCLUDED.seo_description, body_md = EXCLUDED.body_md, preview_md = EXCLUDED.preview_md, paid_md = EXCLUDED.paid_md, updated_at = now()
     RETURNING id`,
    [post.slug, post.title, post.dek, post.series, post.author, post.access, post.status, post.publishedAt ? new Date(post.publishedAt) : null, post.heroImage, post.heroAlt, post.featured, post.seoDescription, post.body, previewMd, paidMd],
  );
  const id = rows[0].id;
  await query(`DELETE FROM post_tags WHERE post_id = $1`, [id]);
  for (const tag of post.tags) {
    await query(`INSERT INTO post_tags (post_id, tag_id) SELECT $1, id FROM tags WHERE slug = $2`, [id, tag]);
  }
  return id;
}

