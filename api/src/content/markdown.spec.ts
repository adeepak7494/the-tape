import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCsv } from './csv';
import { formatIsoOffset } from './format';
import { parsePost, splitBody, toMarkdown } from './markdown';

describe('markdown', () => {
  const raw = readFileSync(join(__dirname, '../../../content/posts/2026-10-25-position-size-that-decides.md'), 'utf8');

  it('splits the sample post on the paywall and exports the same fields', () => {
    const parsed = parsePost(raw);
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.slug).toBe('position-size-that-decides');
    expect(parsed.access).toBe('paid');
    expect(parsed.tags).toEqual(['position-sizing', 'drawdowns']);
    const split = splitBody(parsed.body);
    expect(split.previewMd).toContain('survivable');
    expect(split.previewMd).not.toContain('subscriber-only');
    expect(split.paidMd).toContain('subscriber-only');
    const again = parsePost(toMarkdown(parsed));
    if ('error' in again) throw new Error(again.error);
    expect(again.body).toBe(parsed.body);
    expect(again.publishedAt).toBe(parsed.publishedAt);
    expect(again.seoDescription).toBe(parsed.seoDescription);
    expect(again.featured).toBe(true);
  });

  it('keeps the sample publish time at +05:30', () => {
    expect(formatIsoOffset(new Date('2026-10-25T09:00:00+05:30'))).toBe('2026-10-25T09:00:00+05:30');
  });
});

describe('csv', () => {
  it('reads one x column and the series beside it', () => {
    const parsed = parseCsv('x,Small,Large\n1,100,100\n2,101,95\n');
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.x).toEqual(['1', '2']);
    expect(parsed.series[1].values).toEqual([100, 95]);
  });
});
