import type { Author, EditorListItem, EditorPost, PublicPost, PostCard, Series, Tag, Chart } from './types';

export function apiOrigin(): string {
  return process.env.API_URL ?? 'http://localhost:3000';
}

// Post fetches are uncached. Paid text is only present when the caller passes
// an active subscriber token, and it must not be written into a static shell.
export async function apiGet<T>(path: string, token?: string): Promise<T | null> {
  const res = await fetch(`${apiOrigin()}${path}`, {
    cache: 'no-store',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`The desk could not load ${path} (${res.status}).`);
  return (await res.json()) as T;
}

export const getPosts = (query = '') => apiGet<PostCard[]>(`/api/posts${query}`);
export const getPost = (slug: string, token?: string) => apiGet<PublicPost>(`/api/posts/${encodeURIComponent(slug)}`, token);
export const getSeriesList = () => apiGet<Series[]>('/api/series');
export const getSeries = (slug: string) => apiGet<Series>(`/api/series/${encodeURIComponent(slug)}`);
export const getTags = () => apiGet<Tag[]>('/api/tags');
export const getTag = (slug: string) => apiGet<Tag>(`/api/tags/${encodeURIComponent(slug)}`);
export const getAuthors = () => apiGet<Author[]>('/api/authors');
export const getEditorPosts = (token: string) => apiGet<EditorListItem[]>('/api/editor/posts', token);
export const getEditorPost = (slug: string, token: string) => apiGet<EditorPost>(`/api/editor/posts/${encodeURIComponent(slug)}`, token);
export const getCharts = (token: string) => apiGet<Chart[]>('/api/editor/charts', token);
