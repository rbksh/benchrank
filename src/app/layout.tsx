import React from 'react';
import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Condensed } from 'next/font/google';
import TopBar from '@/components/TopBar';
import '../styles/tailwind.css';

const plex = IBM_Plex_Sans_Condensed({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'BenchRank | Matching engine benchmark',
  description:
    'A limit order book, an open-loop benchmark and a correctness checker for trading engines. Built for the IICPC Summer Trading Hackathon 2026.',
  icons: {
    icon: [{ url: '/favicon.ico', type: 'image/x-icon' }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={plex.variable}>
      <body className={`${plex.className} text-sm min-h-screen flex flex-col`}>
        <TopBar />
        {children}
      </body>
    </html>
  );
}
