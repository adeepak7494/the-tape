export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso));
}

export function readingLabel(minutes: number): string {
  return `${minutes} min read`;
}

export function toLocalInput(iso: string | null): string {
  return iso ? iso.slice(0, 16) : '';
}

export function fromLocalInput(value: string): string | null {
  return value ? `${value}:00+05:30` : null;
}

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function errorText(body: { message?: string | string[] } | null, fallback: string): string {
  if (!body?.message) return fallback;
  return Array.isArray(body.message) ? body.message.join(' ') : body.message;
}

export function safePath(value: string | undefined, fallback: string): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  return value;
}

export function mediaSrc(path: string | null): string | null {
  if (!path) return null;
  const prefix = 'content/images/';
  if (path.startsWith(prefix)) return `/api/media/${path.slice(prefix.length)}`;
  return path;
}
