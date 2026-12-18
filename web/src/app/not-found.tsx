import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="wrap" style={{ padding: '64px 0 80px' }}>
      <h1 style={{ fontSize: 42, marginBottom: 8 }}>Page not found</h1>
      <p className="dek">That page is not on the desk.</p>
      <Link className="btn" href="/" style={{ display: 'inline-block', marginTop: 16, padding: '12px 18px' }}>Back home</Link>
    </main>
  );
}
