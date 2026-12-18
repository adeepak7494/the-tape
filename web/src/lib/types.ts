export type Access = 'free' | 'paid';
export type Status = 'draft' | 'scheduled' | 'published';

export type Series = { slug: string; name: string; blurb: string; cadence: string; sort: number };
export type Tag = { slug: string; label: string };
export type Author = { slug: string; name: string; bio: string; photo: string; role: string };

export type PostCard = {
  slug: string;
  title: string;
  dek: string;
  access: Access;
  publishedAt: string;
  featured: boolean;
  readingMinutes: number;
  heroImage: string | null;
  heroAlt: string | null;
  series: { slug: string; name: string };
  author: { slug: string; name: string };
  tags: Tag[];
};

export type ChartSeries = { name: string; values: number[] };
export type Chart = {
  id: string;
  title: string;
  subtitle: string;
  type: string;
  xLabel: string;
  yLabel: string;
  isSample: boolean;
  source: string;
  x: string[];
  series: ChartSeries[];
};

export type PublicPost = {
  slug: string;
  title: string;
  dek: string;
  access: Access;
  publishedAt: string;
  heroImage: string | null;
  heroAlt: string | null;
  featured: boolean;
  seoDescription: string | null;
  series: Series;
  author: { slug: string; name: string; role: string; bio: string };
  tags: Tag[];
  readingMinutes: number;
  wordCount: number;
  previewMd: string;
  paidMd?: string;
  locked: boolean;
  charts: Chart[];
  related: PostCard[];
};

export type EditorPost = {
  slug: string;
  title: string;
  dek: string;
  access: Access;
  status: Status;
  publishedAt: string | null;
  heroImage: string | null;
  heroAlt: string | null;
  featured: boolean;
  seoDescription: string | null;
  body: string;
  updatedAt: string;
  series: { slug: string; name: string };
  author: { slug: string; name: string };
  tags: Tag[];
};

export type EditorListItem = {
  slug: string;
  title: string;
  access: Access;
  status: Status;
  seriesName: string;
  publishedAt: string | null;
  updatedAt: string;
};
