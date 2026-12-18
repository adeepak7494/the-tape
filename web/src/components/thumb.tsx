const PATHS = [
  'M0 70 L18 62 L36 66 L53 50 L71 56 L89 38 L107 44 L124 22 L142 30 L160 14',
  'M0 68 L18 60 L36 64 L53 52 L71 58 L89 42 L107 48 L124 34 L142 38 L160 24',
  'M0 40 L20 48 L40 36 L60 52 L80 44 L100 60 L120 50 L140 66 L160 58',
  'M0 72 L22 64 L44 70 L66 48 L88 54 L110 30 L132 38 L160 18',
];

export function thumbPath(slug: string): string {
  let hash = 0;
  for (const char of slug) hash = (hash + char.charCodeAt(0)) % PATHS.length;
  return PATHS[hash];
}

export function Thumb({ slug, image, alt }: { slug: string; image?: string | null; alt?: string | null }) {
  if (image) {
    return (
      <div className="thumb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={alt || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
    );
  }
  return (
    <div className="thumb" aria-hidden="true">
      <svg viewBox="0 0 160 90"><path d={thumbPath(slug)} /></svg>
    </div>
  );
}
