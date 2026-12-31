'use client';

import { formatDate } from '@/lib/format';
import type { Status } from '@/lib/types';
import { Badge, Button, SegmentedControl } from '@mantine/core';
import Link from 'next/link';
import { useState } from 'react';

type Row = {
  slug: string;
  title: string;
  access: string;
  status: Status;
  seriesName: string;
  publishedAt: string | null;
  updatedAt: string;
};

export const STATUS_COLOR: Record<Status, string> = { draft: 'gray', scheduled: 'yellow', published: 'green' };
const FILTERS = ['all', 'draft', 'scheduled', 'published'] as const;

export function NewPostButton() {
  return <Button component={Link} href="/editor/new">New post</Button>;
}

export function DeskList({ posts }: { posts: Row[] }) {
  const [filter, setFilter] = useState<string>('all');
  const shown = filter === 'all' ? posts : posts.filter((post) => post.status === filter);
  return (
    <>
      <SegmentedControl mt="lg" value={filter} onChange={setFilter} data={FILTERS.map((item) => ({
        value: item,
        label: `${item[0].toUpperCase()}${item.slice(1)} ${item === 'all' ? posts.length : posts.filter((post) => post.status === item).length}`,
      }))} />
      <div className="editor-list">
        {shown.length === 0 ? <p className="meta">No posts here yet.</p> : shown.map((post) => (
          <Link key={post.slug} href={`/editor/${post.slug}`}>
            <div>
              <h2>{post.title}</h2>
              <div className="meta">{post.seriesName} · {post.access === 'free' ? 'Free' : 'Subscribers'} · {post.publishedAt ? formatDate(post.publishedAt) : 'No publish time'} · updated {formatDate(post.updatedAt)}</div>
            </div>
            <Badge variant="light" color={STATUS_COLOR[post.status]}>{post.status}</Badge>
          </Link>
        ))}
      </div>
    </>
  );
}
