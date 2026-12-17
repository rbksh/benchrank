import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="p-6">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-dim mt-1">
        There is nothing at this address.{' '}
        <Link href="/" className="text-text underline">
          Go to the live market
        </Link>
      </p>
    </main>
  );
}
