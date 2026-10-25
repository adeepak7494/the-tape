import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../db/database.service';
import { formatIsoOffset, readingMinutes, wordCount } from '../content/format';
import { chartIdsIn } from '../content/markdown';

export type ChartDto = {
  id: string;
  title: string;
  subtitle: string;
  type: string;
  xLabel: string;
  yLabel: string;
  isSample: boolean;
  source: string;
  x: string[];
  series: { name: string; values: number[] }[];
};

export type PostCard = {
  slug: string;
  title: string;
  dek: string;
  access: 'free' | 'paid';
  publishedAt: string;
  featured: boolean;
  readingMinutes: number;
  heroImage: string | null;
  heroAlt: string | null;
  series: { slug: string; name: string };
  author: { slug: string; name: string };
  tags: { slug: string; label: string }[];
};

type PostRow = {
  id: string;
  slug: string;
  title: string;
  dek: string;
  access: 'free' | 'paid';
  status: string;
  published_at: Date | null;
  hero_image: string | null;
  hero_alt: string | null;
  featured: boolean;
  seo_description: string | null;
  body_md: string;
  preview_md: string;
  paid_md: string;
  updated_at: Date;
  series: { slug: string; name: string; blurb: string; cadence: string };
  author: { slug: string; name: string; role: string; bio: string };
  tags: { slug: string; label: string }[] | null;
};

const POST_SELECT = `
  SELECT p.id, p.slug, p.title, p.dek, p.access, p.status, p.published_at, p.hero_image, p.hero_alt, p.featured,
         p.seo_description, p.body_md, p.preview_md, p.paid_md, p.updated_at,
         json_build_object('slug', s.slug, 'name', s.name, 'blurb', s.blurb, 'cadence', s.cadence) AS series,
         json_build_object('slug', a.slug, 'name', a.name, 'role', a.role, 'bio', a.bio) AS author,
         COALESCE((SELECT json_agg(json_build_object('slug', t.slug, 'label', t.label) ORDER BY t.label)
                   FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id), '[]'::json) AS tags
  FROM posts p
  JOIN series s ON s.id = p.series_id
  JOIN authors a ON a.id = p.author_id
`;

@Injectable()
export class PostsService {
  constructor(private readonly db: DatabaseService) {}

  async publishDue(): Promise<void> {
    await this.db.query(
      `UPDATE posts SET status = 'published', updated_at = now() WHERE status = 'scheduled' AND published_at <= now()`,
    );
  }

  async listPublic(filter: { series?: string; tag?: string; q?: string }): Promise<PostCard[]> {
    await this.publishDue();
    const q = (filter.q ?? '').trim().slice(0, 100);
    const like = q ? `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%` : null;
    const rows = await this.db.query<PostRow>(
      `${POST_SELECT}
       WHERE p.status = 'published' AND p.published_at <= now()
         AND ($1::text IS NULL OR s.slug = $1)
         AND ($2::text IS NULL OR EXISTS (
           SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id
           WHERE pt.post_id = p.id AND t.slug = $2))
         AND ($3::text IS NULL OR p.title ILIKE $3 ESCAPE '\\' OR p.dek ILIKE $3 ESCAPE '\\' OR p.preview_md ILIKE $3 ESCAPE '\\')
       ORDER BY p.published_at DESC, p.slug ASC`,
      [filter.series || null, filter.tag || null, like],
    );
    return rows.map((row) => this.card(row));
  }

  async getPublic(slug: string, entitled: boolean) {
    await this.publishDue();
    const rows = await this.db.query<PostRow>(
      `${POST_SELECT} WHERE p.slug = $1 AND p.status = 'published' AND p.published_at <= now()`,
      [slug],
    );
    const row = rows[0];
    if (!row) throw new NotFoundException('Post not found');
    const locked = row.access === 'paid' && !entitled;
    const visible = locked ? row.preview_md : row.access === 'free' ? row.body_md : `${row.preview_md}\n\n${row.paid_md}`;
    const charts = await this.chartsFor(visible);
    const related = await this.db.query<PostRow>(
      `${POST_SELECT}
       WHERE p.status = 'published' AND p.published_at <= now() AND s.slug = $1 AND p.slug <> $2
       ORDER BY p.published_at DESC LIMIT 3`,
      [row.series.slug, row.slug],
    );
    const post: Record<string, unknown> = {
      slug: row.slug,
      title: row.title,
      dek: row.dek,
      access: row.access,
      publishedAt: formatIsoOffset(new Date(row.published_at!)),
      heroImage: row.hero_image,
      heroAlt: row.hero_alt,
      featured: row.featured,
      seoDescription: row.seo_description,
      series: row.series,
      author: row.author,
      tags: row.tags ?? [],
      readingMinutes: readingMinutes(row.body_md),
      wordCount: wordCount(row.body_md),
      previewMd: locked || row.access === 'paid' ? row.preview_md : row.body_md,
      locked,
      charts,
      related: related.map((item) => this.card(item)),
    };
    if (!locked && row.access === 'paid') post.paidMd = row.paid_md;
    return post;
  }

  private card(row: PostRow): PostCard {
    return {
      slug: row.slug,
      title: row.title,
      dek: row.dek,
      access: row.access,
      publishedAt: formatIsoOffset(new Date(row.published_at!)),
      featured: row.featured,
      readingMinutes: readingMinutes(row.body_md),
      heroImage: row.hero_image,
      heroAlt: row.hero_alt,
      series: { slug: row.series.slug, name: row.series.name },
      author: { slug: row.author.slug, name: row.author.name },
      tags: row.tags ?? [],
    };
  }

  private async chartsFor(markdown: string): Promise<ChartDto[]> {
    const ids = [...new Set(chartIdsIn(markdown))];
    if (!ids.length) return [];
    const rows = await this.db.query<{
      id: string; title: string; subtitle: string; type: string; x_label: string; y_label: string; is_sample: boolean; source: string;
      data: { x: string[]; series: { name: string; values: number[] }[] };
    }>(`SELECT id, title, subtitle, type, x_label, y_label, is_sample, source, data FROM charts WHERE id = ANY($1::text[])`, [ids]);
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ids.filter((id) => byId.has(id)).map((id) => {
      const row = byId.get(id)!;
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
    });
  }
}
