import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../db/database.service';
import { assertChartData, ChartData, parseCsv } from '../content/csv';
import { formatIsoOffset } from '../content/format';
import { fileNameFor, parsePost, ParsedPost, toMarkdown, validatePost } from '../content/markdown';
import { upsertChart, upsertPost } from '../content/import.service';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export type SavePostInput = {
  slug: string;
  title: string;
  dek: string;
  series: string;
  author: string;
  tags: string[];
  access: 'free' | 'paid';
  status: 'draft' | 'scheduled' | 'published';
  publishedAt?: string | null;
  heroImage?: string | null;
  heroAlt?: string | null;
  featured: boolean;
  seoDescription?: string | null;
  body: string;
};

@Injectable()
export class EditorService {
  constructor(private readonly db: DatabaseService) {}

  async list() {
    const rows = await this.db.query<{
      slug: string; title: string; access: string; status: string; published_at: Date | null; updated_at: Date; series_name: string;
    }>(
      `SELECT p.slug, p.title, p.access, p.status, p.published_at, p.updated_at, s.name AS series_name
       FROM posts p JOIN series s ON s.id = p.series_id
       ORDER BY p.updated_at DESC`,
    );
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      access: row.access,
      status: row.status,
      seriesName: row.series_name,
      publishedAt: row.published_at ? formatIsoOffset(new Date(row.published_at)) : null,
      updatedAt: formatIsoOffset(new Date(row.updated_at)),
    }));
  }

  async get(slug: string) {
    const post = await this.load(slug);
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  async save(currentSlug: string | null, input: SavePostInput) {
    const publishedAt = input.status === 'published' && !input.publishedAt ? formatIsoOffset(new Date()) : input.publishedAt || null;
    const post: ParsedPost = {
      slug: input.slug.trim(),
      title: input.title.trim(),
      dek: input.dek.trim(),
      series: input.series,
      author: input.author,
      tags: input.tags,
      access: input.access,
      status: input.status,
      publishedAt,
      heroImage: blankToNull(input.heroImage),
      heroAlt: blankToNull(input.heroAlt),
      featured: input.featured,
      seoDescription: blankToNull(input.seoDescription),
      body: input.body.replace(/\s+$/, ''),
    };
    if (input.status !== 'draft' && !post.publishedAt) throw new BadRequestException(['publishedAt required']);
    const known = await this.known();
    const problems = validatePost(post, known);
    if (problems.length) throw new BadRequestException(problems);
    if (!currentSlug) {
      const taken = await this.db.query(`SELECT 1 FROM posts WHERE slug = $1`, [post.slug]);
      if (taken.length) throw new BadRequestException([`A post with slug "${post.slug}" already exists.`]);
    } else {
      const existing = await this.db.query<{ published_at: Date | null }>(`SELECT published_at FROM posts WHERE slug = $1`, [currentSlug]);
      if (!existing[0]) throw new NotFoundException('Post not found');
      if (currentSlug !== post.slug) {
        if (existing[0].published_at) throw new BadRequestException(['The slug cannot change after the post has a publish time.']);
        const taken = await this.db.query(`SELECT 1 FROM posts WHERE slug = $1`, [post.slug]);
        if (taken.length) throw new BadRequestException([`A post with slug "${post.slug}" already exists.`]);
      } else if (post.status === 'draft' && !post.publishedAt && existing[0].published_at) {
        post.publishedAt = formatIsoOffset(new Date(existing[0].published_at));
      }
    }
    await this.db.tx(async (query) => {
      if (currentSlug && currentSlug !== post.slug) await query(`UPDATE posts SET slug = $1 WHERE slug = $2`, [post.slug, currentSlug]);
      await upsertPost(query, post);
    });
    return this.get(post.slug);
  }

  async exportMarkdown(slug: string): Promise<{ filename: string; markdown: string }> {
    const post = await this.load(slug);
    if (!post) throw new NotFoundException('Post not found');
    const parsed: ParsedPost = {
      slug: post.slug,
      title: post.title,
      dek: post.dek,
      series: post.series.slug,
      author: post.author.slug,
      tags: post.tags.map((tag) => tag.slug),
      access: post.access,
      status: post.status,
      publishedAt: post.publishedAt,
      heroImage: post.heroImage,
      heroAlt: post.heroAlt,
      featured: post.featured,
      seoDescription: post.seoDescription,
      body: post.body,
    };
    return { filename: fileNameFor(parsed, new Date(post.updatedAt)), markdown: toMarkdown(parsed) };
  }

  async importMarkdown(markdown: string) {
    const parsed = parsePost(markdown);
    if ('error' in parsed) throw new BadRequestException([parsed.error]);
    const known = await this.known();
    const problems = validatePost(parsed, known);
    if (problems.length) throw new BadRequestException(problems);
    await this.db.tx(async (query) => upsertPost(query, parsed));
    return this.get(parsed.slug);
  }

  async charts() {
    const rows = await this.db.query<{
      id: string; title: string; subtitle: string; type: string; x_label: string; y_label: string; is_sample: boolean; source: string;
      data: ChartData;
    }>(`SELECT id, title, subtitle, type, x_label, y_label, is_sample, source, data FROM charts ORDER BY id`);
    return rows.map(mapChart);
  }

  async saveChart(input: {
    id: string; title: string; subtitle?: string; type?: string; xLabel?: string; yLabel?: string; isSample: boolean; source?: string; x: string[]; series: { name: string; values: number[] }[];
  }) {
    if (!SLUG.test(input.id)) throw new BadRequestException(['Chart id must be lowercase letters, digits and hyphens.']);
    if (!input.title?.trim()) throw new BadRequestException(['Chart title is required.']);
    const chart = {
      id: input.id,
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() ?? '',
      type: input.type?.trim() || 'line',
      xLabel: input.xLabel?.trim() ?? '',
      yLabel: input.yLabel?.trim() ?? '',
      isSample: input.isSample,
      source: input.source?.trim() ?? '',
      data: { x: input.x, series: input.series },
    };
    const problem = assertChartData(chart.data);
    if (problem) throw new BadRequestException([problem]);
    if (!chart.isSample && !chart.source) throw new BadRequestException(['real data needs a source']);
    await this.db.tx(async (query) => upsertChart(query, chart));
    return (await this.charts()).find((item) => item.id === chart.id);
  }

  async chartFromCsv(input: { id: string; title: string; subtitle?: string; type?: string; xLabel?: string; yLabel?: string; isSample: boolean; source?: string; csv: string }) {
    const parsed = parseCsv(input.csv);
    if ('error' in parsed) throw new BadRequestException([parsed.error]);
    return this.saveChart({ ...input, x: parsed.x, series: parsed.series });
  }

  private async known() {
    const [series, authors, tags, charts] = await Promise.all([
      this.db.query<{ slug: string }>(`SELECT slug FROM series`),
      this.db.query<{ slug: string }>(`SELECT slug FROM authors`),
      this.db.query<{ slug: string }>(`SELECT slug FROM tags`),
      this.db.query<{ id: string }>(`SELECT id FROM charts`),
    ]);
    return {
      series: new Set(series.map((item) => item.slug)),
      authors: new Set(authors.map((item) => item.slug)),
      tags: new Set(tags.map((item) => item.slug)),
      charts: new Set(charts.map((item) => item.id)),
    };
  }

  private async load(slug: string) {
    const rows = await this.db.query<{
      slug: string; title: string; dek: string; access: 'free' | 'paid'; status: 'draft' | 'scheduled' | 'published';
      published_at: Date | null; hero_image: string | null; hero_alt: string | null; featured: boolean; seo_description: string | null;
      body_md: string; preview_md: string; paid_md: string; updated_at: Date;
      series: { slug: string; name: string }; author: { slug: string; name: string }; tags: { slug: string; label: string }[] | null;
    }>(
      `SELECT p.slug, p.title, p.dek, p.access, p.status, p.published_at, p.hero_image, p.hero_alt, p.featured, p.seo_description,
              p.body_md, p.preview_md, p.paid_md, p.updated_at,
              json_build_object('slug', s.slug, 'name', s.name) AS series,
              json_build_object('slug', a.slug, 'name', a.name) AS author,
              COALESCE((SELECT json_agg(json_build_object('slug', t.slug, 'label', t.label) ORDER BY t.label)
                        FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id), '[]'::json) AS tags
       FROM posts p JOIN series s ON s.id = p.series_id JOIN authors a ON a.id = p.author_id
       WHERE p.slug = $1`,
      [slug],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      slug: row.slug,
      title: row.title,
      dek: row.dek,
      access: row.access,
      status: row.status,
      publishedAt: row.published_at ? formatIsoOffset(new Date(row.published_at)) : null,
      heroImage: row.hero_image,
      heroAlt: row.hero_alt,
      featured: row.featured,
      seoDescription: row.seo_description,
      body: row.body_md,
      previewMd: row.preview_md,
      paidMd: row.paid_md,
      updatedAt: new Date(row.updated_at).toISOString(),
      series: row.series,
      author: row.author,
      tags: row.tags ?? [],
    };
  }
}

function blankToNull(value?: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function mapChart(row: { id: string; title: string; subtitle: string; type: string; x_label: string; y_label: string; is_sample: boolean; source: string; data: ChartData }) {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    type: row.type,
    xLabel: row.x_label,
    yLabel: row.y_label,
    isSample: row.is_sample,
    source: row.source,
    x: row.data.x,
    series: row.data.series,
  };
}
