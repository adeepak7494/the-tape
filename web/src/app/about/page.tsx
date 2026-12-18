import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About',
  description: 'Independent notes on markets and trading.',
};

export default function About() {
  return (
    <main>
      <article className="art" style={{ paddingTop: 48, paddingBottom: 80 }}>
        <div className="kicker">The desk</div>
        <h1>About The Tape</h1>
        <p className="dek">Independent notes on markets and trading.</p>
        <div className="body" style={{ paddingTop: 28 }}>
          <p>The Tape writes about how trades are sized, read, and recorded. A few posts are free. The rest open with a preview, and the rest of the piece is for subscribers.</p>
          <p>A free 30-day trial unlocks the paid section. Joining the Sunday email list does not. There is no mailer wired up yet, so a newsletter signup only stores the address.</p>
          <p>This is educational writing, not investment advice. Trading involves the risk of loss. Past results do not predict future results.</p>
        </div>
      </article>
    </main>
  );
}
