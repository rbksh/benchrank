import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center text-center p-4">
      <p className="text-9xl font-bold text-primary/20">404</p>
      <h1 className="text-2xl font-medium mb-2">Page not found</h1>
      <p className="text-muted-foreground mb-8">There is nothing at this address.</p>
      <Link
        href="/"
        className="bg-primary text-primary-foreground px-6 py-3 rounded-lg font-medium hover:bg-primary/90 transition-colors"
      >
        Back to the leaderboard
      </Link>
    </main>
  );
}
