import type { Metadata } from 'next';
import { Inter, Newsreader } from 'next/font/google';
import { Suspense } from 'react';
import { HeaderFallback, HomeTopbar, SiteFooter, SiteHeader } from '@/components/shell';
import './globals.css';

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-inter' });
const newsreader = Newsreader({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-newsreader' });

export const metadata: Metadata = {
  title: {
    default: 'The Tape: independent notes on markets and trading',
    template: '%s | The Tape',
  },
  description: 'Independent notes on markets and trading.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mantine-color-scheme="light" className={`${inter.variable} ${newsreader.variable}`}>
      <body>
        <Suspense fallback={null}>
          <HomeTopbar />
        </Suspense>
        <Suspense fallback={<HeaderFallback />}>
          <SiteHeader />
        </Suspense>
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
